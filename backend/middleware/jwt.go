package middleware

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"slices"

	"github.com/golang-jwt/jwt/v5"
	echoMiddleware "github.com/labstack/echo-jwt/v4"
	"github.com/labstack/echo/v4"

	"github.com/chaitin/panda-wiki/config"
	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/repo/pg"
)

type JWTMiddleware struct {
	config         *config.Config
	jwtMiddleware  echo.MiddlewareFunc
	logger         *log.Logger
	userAccessRepo *pg.UserAccessRepository
}

func NewJWTMiddleware(config *config.Config, logger *log.Logger, userAccessRepo *pg.UserAccessRepository) *JWTMiddleware {
	jwtMiddleware := echoMiddleware.WithConfig(echoMiddleware.Config{
		SigningKey: []byte(config.Auth.JWT.Secret),
		ErrorHandler: func(c echo.Context, err error) error {
			logger.Error("jwt auth failed", log.Error(err))
			return c.JSON(http.StatusUnauthorized, domain.PWResponse{
				Success: false,
				Message: "Unauthorized",
			})
		},
	})
	return &JWTMiddleware{
		config:         config,
		jwtMiddleware:  jwtMiddleware,
		logger:         logger.WithModule("middleware.jwt"),
		userAccessRepo: userAccessRepo,
	}
}

func (m *JWTMiddleware) Authorize(next echo.HandlerFunc) echo.HandlerFunc {
	return m.jwtMiddleware(func(c echo.Context) error {
		if userID, ok := m.MustGetUserID(c); ok {
			ctx := context.WithValue(c.Request().Context(), domain.CtxAuthInfoKey, &domain.CtxAuthInfo{
				UserId: userID,
			})

			req := c.Request().WithContext(ctx)
			c.SetRequest(req)

			m.userAccessRepo.UpdateAccessTime(userID)
		}
		return next(c)
	})
}

func (m *JWTMiddleware) ValidateUserRole(role consts.UserRole) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c echo.Context) error {
			authInfo := domain.GetAuthInfoFromCtx(c.Request().Context())
			if authInfo == nil {
				return c.JSON(http.StatusUnauthorized, domain.PWResponse{
					Success: false,
					Message: "Unauthorized",
				})
			}

			valid, err := m.userAccessRepo.ValidateRole(authInfo.UserId, role)

			if err != nil || !valid {
				m.logger.Error("ValidateRole check", log.Any("user_id", authInfo.UserId), log.Any("valid", valid))
				return c.JSON(http.StatusForbidden, domain.PWResponse{
					Success: false,
					Message: "StatusForbidden ValidateRole",
				})
			}
			return next(c)
		}
	}
}

func (m *JWTMiddleware) ValidateKBUserPerm(perm consts.UserKBPermission) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c echo.Context) error {
			authInfo := domain.GetAuthInfoFromCtx(c.Request().Context())
			if authInfo == nil {
				return c.JSON(http.StatusUnauthorized, domain.PWResponse{
					Success: false,
					Message: "Unauthorized",
				})
			}

			kbId, err := GetKbID(c)
			if err != nil || kbId == "" {
				return c.JSON(http.StatusBadRequest, domain.PWResponse{
					Success: false,
					Message: "knowledge base ID is required",
				})
			}

			valid, err := m.userAccessRepo.ValidateKBPerm(kbId, authInfo.UserId, perm)
			if err != nil || !valid {
				if err != nil {
					m.logger.Error("ValidateKBUserPerm ValidateKBPerm failed", log.Error(err))
				} else {
					m.logger.Info("ValidateKBUserPerm ValidateKBPerm failed", log.String("kb_id", kbId), log.String("user_id", authInfo.UserId))
				}
				return c.JSON(http.StatusForbidden, domain.PWResponse{
					Success: false,
					Message: "Unauthorized ValidateKBPerm",
				})
			}
			return next(c)
		}
	}
}

func (m *JWTMiddleware) ValidateLicenseEdition(needEditions ...consts.LicenseEdition) echo.MiddlewareFunc {
	return func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c echo.Context) error {

			edition, ok := c.Get("edition").(consts.LicenseEdition)
			if !ok {
				return c.JSON(http.StatusForbidden, domain.PWResponse{
					Success: false,
					Message: "Unauthorized ValidateLicenseEdition",
				})
			}

			if !slices.Contains(needEditions, edition) {
				return c.JSON(http.StatusForbidden, domain.PWResponse{
					Success: false,
					Message: "Unauthorized ValidateLicenseEdition",
				})
			}

			return next(c)
		}
	}
}

func (m *JWTMiddleware) MustGetUserID(c echo.Context) (string, bool) {
	user, ok := c.Get("user").(*jwt.Token)
	if !ok || user == nil {
		return "", false
	}
	claims, ok := user.Claims.(jwt.MapClaims)
	if !ok {
		return "", false
	}
	id, ok := claims["id"].(string)
	return id, ok
}

func GetKbID(c echo.Context) (string, error) {
	usesID := c.Path() == "/api/v1/knowledge_base/detail"
	switch c.Request().Method {
	case http.MethodGet, http.MethodDelete:
		if usesID {
			return c.QueryParam("id"), nil
		}
		return c.QueryParam("kb_id"), nil

	case http.MethodPost, http.MethodPatch, http.MethodPut:
		body, err := io.ReadAll(c.Request().Body)
		if err != nil {
			return "", err
		}
		c.Request().Body = io.NopCloser(bytes.NewReader(body))

		if usesID {
			var target struct {
				ID string `json:"id"`
			}
			if err := json.Unmarshal(body, &target); err != nil {
				return "", err
			}
			return target.ID, nil
		}
		var target struct {
			KBID string `json:"kb_id"`
		}
		if err := json.Unmarshal(body, &target); err != nil {
			return "", err
		}
		return target.KBID, nil
	default:
		return "", nil
	}
}
