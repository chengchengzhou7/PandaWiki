import {
  deleteApiV1KnowledgeBaseUserDelete,
  getApiV1KnowledgeBaseUserList,
} from '@/request/KnowledgeBase';
import { ConstsUserRole, V1KBUserListItemResp } from '@/request/types';
import { useAppSelector } from '@/store';
import { setRefreshAdminRequest } from '@/store/slices/config';
import { Ellipsis, message, Modal } from '@ctzhian/ui';
import { IconTianjiachengyuan } from '@panda-wiki/icons';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PersonRemoveOutlined from '@mui/icons-material/PersonRemoveOutlined';
import {
  Avatar,
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import AddRole from './AddRole';
import { getSitePermissionLabel } from './sitePermissions';

const SiteAccessControl = () => {
  const { kb_id, user } = useAppSelector(state => state.config);
  const dispatch = useDispatch();

  const [addOpen, setAddOpen] = useState(false);
  const [adminList, setAdminList] = useState<V1KBUserListItemResp[] | null>(null);

  const getUserList = useCallback(async () => {
    if (!kb_id) return;
    try {
      const users = await getApiV1KnowledgeBaseUserList({ kb_id });
      setAdminList(users || []);
    } catch {
      // The request client displays the server error.
    }
  }, [kb_id]);

  useEffect(() => {
    getUserList();
  }, [getUserList]);

  useEffect(() => {
    dispatch(setRefreshAdminRequest(getUserList));
    return () => {
      dispatch(setRefreshAdminRequest(() => {}));
    };
  }, [dispatch, getUserList]);

  const onDeleteUser = (id: string) => {
    Modal.confirm({
      title: '移除站点管理员',
      content: '确定移除该账号在本站的权限吗？',
      okButtonProps: {
        color: 'error',
      },
      onOk: () => {
        deleteApiV1KnowledgeBaseUserDelete({
          kb_id,
          user_id: id,
        }).then(() => {
          getUserList();
          message.success('已移除本站权限');
        });
      },
    });
  };

  return (
    <Box
      component='section'
      aria-labelledby='wiki-administrators-title'
      sx={{
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: 880,
        mx: 'auto',
        px: { xs: 2, md: 4 },
        py: 3,
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent='space-between'
        gap={2}
        sx={{ mb: 2.5 }}
      >
        <Typography
          component='h2'
          id='wiki-administrators-title'
          sx={{ fontSize: 20, fontWeight: 600 }}
        >
          Wiki 站管理员
        </Typography>
        <Button
          size='small'
          variant='contained'
          disableElevation
          startIcon={<IconTianjiachengyuan />}
          disabled={adminList === null}
          onClick={() => setAddOpen(true)}
          sx={{ minHeight: 36, px: 1.75 }}
        >
          添加 Wiki 站管理员
        </Button>
      </Stack>

      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          overflowX: 'auto',
        }}
      >
        <Table
          size='small'
          aria-labelledby='wiki-administrators-title'
          sx={{
            tableLayout: 'fixed',
            '& .MuiTableCell-root': {
              borderColor: 'divider',
              px: { xs: 1, sm: 2 },
            },
            '& .MuiTableCell-head': { color: 'text.secondary', fontWeight: 500 },
            '& .MuiTableBody-root .MuiTableRow-root:last-child td': { borderBottom: 0 },
          }}
        >
          <TableHead sx={{ bgcolor: 'action.hover' }}>
            <TableRow>
              <TableCell scope='col'>账号</TableCell>
              <TableCell scope='col' sx={{ width: { xs: '42%', sm: '30%' } }}>
                本站权限
              </TableCell>
              <TableCell
                scope='col'
                align='center'
                sx={{ width: { xs: 45, sm: 72 } }}
              >
                操作
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {adminList?.map(member => {
              const isAdmin = member.role === ConstsUserRole.UserRoleAdmin;
              const isCurrentUser = member.id === user.id;
              const lockedReason = isAdmin
                ? '超级管理员拥有所有站点的完全控制权限'
                : '不能修改或移除自己的站点权限';
              return (
                <TableRow key={member.id} hover>
                  <TableCell sx={{ py: 1.5 }}>
                    <Stack direction='row' alignItems='center' gap={1.25}>
                      <Avatar
                        aria-hidden
                        sx={{
                          width: 32,
                          height: 32,
                          flexShrink: 0,
                          display: { xs: 'none', sm: 'flex' },
                          bgcolor: isAdmin ? 'primary.main' : 'action.selected',
                          color: isAdmin ? 'primary.contrastText' : 'text.primary',
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      >
                        {Array.from(member.account || '?')[0].toLocaleUpperCase()}
                      </Avatar>
                      <Ellipsis
                        sx={{ minWidth: 0, fontSize: 14, fontWeight: 500 }}
                      >
                        {member.account}
                      </Ellipsis>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size='small'
                      label={
                        isAdmin ? '超级管理员' : getSitePermissionLabel(member.perms)
                      }
                      color={isAdmin ? 'primary' : 'default'}
                      variant={isAdmin ? 'outlined' : 'filled'}
                      sx={{
                        maxWidth: '100%',
                        fontSize: 12,
                        '& .MuiChip-label': { px: 0.75 },
                      }}
                    />
                  </TableCell>
                  <TableCell align='center'>
                    {isAdmin || isCurrentUser ? (
                      <Tooltip title={lockedReason}>
                        <LockOutlined
                          aria-label={lockedReason}
                          sx={{
                            display: 'inline-block',
                            verticalAlign: 'middle',
                            color: 'text.disabled',
                            fontSize: 16,
                          }}
                        />
                      </Tooltip>
                    ) : (
                      <Tooltip title='移除本站权限'>
                        <IconButton
                          size='small'
                          aria-label={`移除 ${member.account} 的本站权限`}
                          onClick={() => onDeleteUser(member.id!)}
                          sx={{ '&:hover': { color: 'error.main' } }}
                        >
                          <PersonRemoveOutlined sx={{ fontSize: 17 }} />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {!adminList?.length && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  align='center'
                  sx={{ py: 3, color: 'text.secondary' }}
                >
                  {adminList === null ? '正在加载管理员…' : '暂无站点管理员'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      {adminList && (
        <AddRole
          open={addOpen}
          administrators={adminList}
          onCancel={() => setAddOpen(false)}
          onOk={async () => {
            await getUserList();
            setAddOpen(false);
          }}
        />
      )}
    </Box>
  );
};

const CardKB = () => {
  const kbId = useAppSelector(state => state.config.kb_id);
  return <SiteAccessControl key={kbId} />;
};

export default CardKB;
