package usecase

import (
	"context"
	"crypto/subtle"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/chaitin/panda-wiki/domain"
)

const (
	DefaultMCPToolName        = "get_docs"
	DefaultMCPToolDescription = "搜索本站已发布且可被访问和问答的文档，返回标题、摘要、片段和链接。"
)

var (
	ErrMCPDisabled     = errors.New("MCP is unavailable for this site")
	ErrMCPUnauthorized = errors.New("valid MCP access password required")
	ErrInvalidMCPQuery = errors.New("query must contain 1 to 200 characters and limit must be between 1 and 10")
	mcpToolNamePattern = regexp.MustCompile(`^[a-zA-Z0-9_.-]{1,64}$`)
)

func validateMCPSettings(settings *domain.MCPServerSettings) error {
	settings.DocsToolSettings.Name = strings.TrimSpace(settings.DocsToolSettings.Name)
	settings.DocsToolSettings.Desc = strings.TrimSpace(settings.DocsToolSettings.Desc)
	settings.SampleAuth.Password = strings.TrimSpace(settings.SampleAuth.Password)
	if settings.DocsToolSettings.Name != "" && !mcpToolNamePattern.MatchString(settings.DocsToolSettings.Name) {
		return errors.New("MCP tool name must contain 1 to 64 letters, digits, periods, hyphens or underscores")
	}
	if settings.IsEnabled && settings.SampleAuth.Enabled && settings.SampleAuth.Password == "" {
		return errors.New("MCP access password is required")
	}
	return nil
}

type MCPAccess struct {
	Tool    domain.MCPToolSettings
	BaseURL string
}

func (u *AppUsecase) AuthorizeMCP(ctx context.Context, kbID, password string) (MCPAccess, error) {
	var result MCPAccess
	settings, err := u.repo.GetMCPServerSettings(ctx, kbID)
	if err != nil {
		return result, err
	}
	if !settings.IsEnabled {
		return result, ErrMCPDisabled
	}
	kb, err := u.kbRepo.GetKnowledgeBaseByID(ctx, kbID)
	if err != nil {
		return result, fmt.Errorf("get MCP site: %w", err)
	}
	access := kb.AccessSettings
	if access.IsForbidden || ((access.SimpleAuth.Enabled || access.EnterpriseAuth.Enabled) && !settings.SampleAuth.Enabled) {
		return result, ErrMCPDisabled
	}
	if settings.SampleAuth.Enabled &&
		(settings.SampleAuth.Password == "" || subtle.ConstantTimeCompare([]byte(settings.SampleAuth.Password), []byte(password)) != 1) {
		return result, ErrMCPUnauthorized
	}

	tool := settings.DocsToolSettings
	if !mcpToolNamePattern.MatchString(tool.Name) {
		tool.Name = DefaultMCPToolName
	}
	if strings.TrimSpace(tool.Desc) == "" {
		tool.Desc = DefaultMCPToolDescription
	}
	return MCPAccess{Tool: tool, BaseURL: access.BaseURL}, nil
}

func (u *AppUsecase) SearchMCPDocuments(ctx context.Context, kbID, query string, limit int) ([]domain.MCPDocument, error) {
	query = strings.TrimSpace(query)
	if query == "" || utf8.RuneCountInString(query) > 200 || limit < 1 || limit > 10 {
		return nil, ErrInvalidMCPQuery
	}
	return u.nodeRepo.FindMCPDocuments(ctx, kbID, query, limit)
}
