package pg

import (
	"context"
	"fmt"

	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
)

// FindMCPDocuments searches the latest published snapshot and applies current node permissions.
func (r *NodeRepository) FindMCPDocuments(ctx context.Context, kbID, query string, limit int) ([]domain.MCPDocument, error) {
	docs := make([]domain.MCPDocument, 0)
	statement := r.db.WithContext(ctx).
		Table("kb_release_node_releases AS link").
		Joins("JOIN node_releases AS published ON published.id = link.node_release_id AND published.kb_id = link.kb_id").
		Joins("JOIN nodes ON nodes.id = published.node_id AND nodes.kb_id = link.kb_id").
		Where("link.kb_id = ?", kbID).
		Where("link.release_id = (SELECT id FROM kb_releases WHERE kb_id = ? ORDER BY created_at DESC, id DESC LIMIT 1)", kbID).
		Where("published.type = ?", domain.NodeTypeDocument).
		Where("nodes.permissions->>'visitable' = ? AND nodes.permissions->>'answerable' = ?",
			consts.NodeAccessPermOpen, consts.NodeAccessPermOpen).
		Where(`(strpos(lower(published.name), lower(?)) > 0
			OR strpos(lower(published.meta->>'summary'), lower(?)) > 0
			OR strpos(lower(published.content), lower(?)) > 0)`, query, query, query).
		Select(`published.node_id AS id, published.name AS title,
			left(coalesce(published.meta->>'summary', ''), 600) AS summary,
			regexp_replace(substring(coalesce(published.content, '')
				from greatest(1, strpos(lower(published.content), lower(?)) - 100) for 600),
				'<[^>]*>', ' ', 'g') AS excerpt`, query).
		Order("published.updated_at DESC, published.node_id ASC").
		Limit(limit)
	if err := statement.Find(&docs).Error; err != nil {
		return nil, fmt.Errorf("search published MCP documents: %w", err)
	}
	return docs, nil
}
