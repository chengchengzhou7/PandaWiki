package share

import (
	"context"
	"encoding/json"
	"errors"
	"html"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/labstack/echo/v4"
	"github.com/mark3labs/mcp-go/mcp"
	"github.com/mark3labs/mcp-go/server"

	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/usecase"
)

type ShareMCPHandler struct {
	app    *usecase.AppUsecase
	logger *log.Logger
}

func NewShareMCPHandler(e *echo.Echo, app *usecase.AppUsecase, logger *log.Logger) *ShareMCPHandler {
	h := &ShareMCPHandler{app: app, logger: logger.WithModule("handler.share.mcp")}
	e.Match([]string{http.MethodPost, http.MethodGet}, "/mcp", h.serve)
	return h
}

func (h *ShareMCPHandler) serve(c echo.Context) error {
	req := c.Request()
	c.Response().Header().Set("Cache-Control", "no-store")
	siteURL := url.URL{Scheme: c.Scheme(), Host: req.Host}
	if origin := req.Header.Get("Origin"); origin != "" && !strings.EqualFold(origin, siteURL.String()) {
		return c.NoContent(http.StatusForbidden)
	}

	// The site gateway sets this header from the matched Wiki route.
	kbID := req.Header.Get("X-KB-ID")
	if kbID == "" {
		return c.NoContent(http.StatusNotFound)
	}
	scheme, credential, _ := strings.Cut(req.Header.Get("Authorization"), " ")
	if !strings.EqualFold(scheme, "Bearer") {
		credential = ""
	}

	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()
	access, err := h.app.AuthorizeMCP(ctx, kbID, strings.TrimSpace(credential))
	switch {
	case errors.Is(err, usecase.ErrMCPDisabled):
		return c.NoContent(http.StatusNotFound)
	case errors.Is(err, usecase.ErrMCPUnauthorized):
		c.Response().Header().Set("WWW-Authenticate", `Bearer realm="PandaWiki MCP"`)
		return c.NoContent(http.StatusUnauthorized)
	case err != nil:
		h.logger.Error("authorize MCP request", log.Error(err))
		return c.NoContent(http.StatusInternalServerError)
	}

	documentBase := &siteURL
	if configuredURL, err := url.Parse(access.BaseURL); err == nil &&
		(configuredURL.Scheme == "http" || configuredURL.Scheme == "https") &&
		configuredURL.Host != "" && configuredURL.User == nil {
		configuredURL.RawQuery = ""
		configuredURL.Fragment = ""
		documentBase = configuredURL
	}

	mcpServer := server.NewMCPServer("PandaWiki", "1.0.0", server.WithToolCapabilities(false))
	mcpServer.AddTool(mcp.NewTool(access.Tool.Name,
		mcp.WithDescription(access.Tool.Desc),
		mcp.WithString("query", mcp.Required(), mcp.Description("Search keyword or phrase")),
		mcp.WithNumber("limit", mcp.Description("Maximum results, 1 to 10 (default 5)")),
	), func(ctx context.Context, call mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		var input struct {
			Query string `json:"query"`
			Limit int    `json:"limit"`
		}
		input.Limit = 5
		if err := call.BindArguments(&input); err != nil {
			return mcp.NewToolResultError(usecase.ErrInvalidMCPQuery.Error()), nil
		}
		docs, err := h.app.SearchMCPDocuments(ctx, kbID, input.Query, input.Limit)
		if errors.Is(err, usecase.ErrInvalidMCPQuery) {
			return mcp.NewToolResultError(err.Error()), nil
		}
		if err != nil {
			h.logger.Error("search MCP documents", log.Error(err))
			return mcp.NewToolResultError("Unable to search Wiki documents"), nil
		}
		for i := range docs {
			docs[i].URL = documentBase.JoinPath("node", docs[i].ID).String()
			docs[i].Excerpt = strings.Join(strings.Fields(html.UnescapeString(docs[i].Excerpt)), " ")
		}
		result, err := json.Marshal(docs)
		if err != nil {
			return nil, err
		}
		return mcp.NewToolResultText(string(result)), nil
	})

	req.Body = http.MaxBytesReader(c.Response(), req.Body, 64<<10)
	transport := server.NewStreamableHTTPServer(mcpServer,
		server.WithStateLess(true),
		server.WithDisableStreaming(true),
	)
	transport.ServeHTTP(c.Response(), req.WithContext(ctx))
	return nil
}
