'use client';

import { DocWidth } from '@/constant';
import { useBasePath } from '@/hooks';
import { getDocContentSx } from '@/utils/getDocContentSx';
import { useStore } from '@/provider';
import { V1ShareNodeDetailResp } from '@/request/types';
import { copyText, findAdjacentDocuments } from '@/utils';
import { Editor, UseTiptapReturn } from '@ctzhian/tiptap';
import { Box, alpha } from '@mui/material';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import FolderList from './folderList';
import AdjacentDocNav from './components/AdjacentDocNav';
import DocMetaInfo from './components/DocMetaInfo';

dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

const DocContent = ({
  info,
  docWidth,
  editorRef,
  characterCount,
}: {
  docWidth?: string;
  info?: V1ShareNodeDetailResp;
  editorRef: UseTiptapReturn;
  characterCount?: number;
}) => {
  const { mobile = false, catalogWidth, tree } = useStore();
  const basePath = useBasePath();
  const { id: docId } = useParams<{ id: string }>();

  const adjacentDocs = useMemo(() => {
    if (!tree || !docId || info?.type !== 2) return undefined;
    return findAdjacentDocuments(tree, docId);
  }, [tree, docId, info?.type]);

  if (!editorRef || !info) return null;

  const onCopyDocMd = () => {
    copyText(editorRef.getMarkdown() || '');
  };

  return (
    <Box
      id='doc-content'
      sx={theme => ({
        wordBreak: 'break-all',
        color: 'text.primary',
        position: 'relative',
        zIndex: 1,
        '& ::selection': {
          backgroundColor: `${alpha(theme.palette.primary.main, 0.2)} !important`,
        },
        ...(getDocContentSx({
          docWidth: docWidth || 'full',
          mobile,
          catalogWidth: catalogWidth ?? 260,
        }) as Record<string, unknown>),
      })}
    >
      <DocMetaInfo
        info={info}
        characterCount={characterCount}
        onCopyDocMd={onCopyDocMd}
      />

      {info?.meta?.summary && (
        <Box
          sx={{
            mb: 6,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '10px',
            bgcolor: 'background.paper3',
            p: '20px',
            fontSize: 14,
            lineHeight: '28px',
            backdropFilter: 'blur(5px)',
          }}
        >
          <Box sx={{ fontWeight: 'bold', mb: 2, lineHeight: '22px' }}>
            内容摘要
          </Box>
          <Box>{info?.meta?.summary}</Box>
        </Box>
      )}

      <Box
        className='editor-container'
        sx={{
          mt: 6,
          '.tiptap.ProseMirror': {
            '.tableWrapper': {
              width:
                docWidth === 'full'
                  ? '100%'
                  : DocWidth[docWidth as keyof typeof DocWidth].value,
              overflowX: 'auto',
              ...(docWidth !== 'full' && { maxWidth: '100%' }),
              ...(mobile && { width: '100%' }),
            },
          },
        }}
      >
        {info.type === 2 && editorRef.editor && (
          <Editor editor={editorRef.editor} />
        )}
        {info.type === 1 && <FolderList list={info.list} />}
      </Box>

      {adjacentDocs && (adjacentDocs.prev || adjacentDocs.next) && (
        <AdjacentDocNav
          prev={adjacentDocs.prev}
          next={adjacentDocs.next}
          basePath={basePath}
        />
      )}

    </Box>
  );
};

export default DocContent;
