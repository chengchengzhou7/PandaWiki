import { getApiV1UserList } from '@/request/User';
import { postApiV1KnowledgeBaseUserInvite } from '@/request/KnowledgeBase';
import {
  ConstsUserKBPermission,
  ConstsUserRole,
  V1KBUserListItemResp,
  V1UserListItemResp,
} from '@/request/types';
import { Ellipsis, message, Modal } from '@ctzhian/ui';
import {
  Avatar,
  Box,
  Chip,
  Radio,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import { useAppSelector } from '@/store';
import { getSitePermissionLabel } from './sitePermissions';

interface AddRoleProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => Promise<void>;
  administrators: V1KBUserListItemResp[];
}

const AddRole = ({ open, onCancel, onOk, administrators }: AddRoleProps) => {
  const { kb_id } = useAppSelector(state => state.config);
  const [list, setList] = useState<V1UserListItemResp[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const siteMembers = new Map(administrators.map(user => [user.id, user]));
  const isEligible = (user: V1UserListItemResp) =>
    !!user.id &&
    user.role === ConstsUserRole.UserRoleUser &&
    !siteMembers.has(user.id);
  const selectedUser = list.find(user => user.id === selectedUserId);
  const canInvite = !!selectedUser && isEligible(selectedUser);

  const onSubmit = async () => {
    if (!canInvite || loading || submitting) return;
    setSubmitting(true);
    try {
      await postApiV1KnowledgeBaseUserInvite({
        kb_id,
        user_id: selectedUserId,
        perm: ConstsUserKBPermission.UserKBPermissionFullControl,
      });
      await onOk();
      message.success('添加成功');
    } catch {
      // The request client displays the server error.
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setList([]);
    setSelectedUserId('');
    setLoading(true);
    getApiV1UserList({ signal: controller.signal })
      .then(res => {
        if (!controller.signal.aborted) setList(res.users || []);
      })
      .catch(() => {
        // The request client displays the server error.
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, kb_id]);

  return (
    <Modal
      title='添加 Wiki 站管理员'
      open={open}
      onCancel={submitting ? undefined : onCancel}
      onOk={onSubmit}
      okText='添加'
      okButtonProps={{
        disabled: loading || !canInvite,
        loading: submitting,
      }}
      width={680}
    >
      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          maxHeight: 'min(48vh, 360px)',
          overflow: 'auto',
        }}
      >
        <Table
          size='small'
          stickyHeader
          aria-label='可添加的 Wiki 站管理员账号'
          sx={{
            tableLayout: 'fixed',
            '& .MuiTableCell-root': { borderColor: 'divider' },
            '& .MuiTableCell-root:first-of-type': {
              width: 56,
              paddingInline: '0 !important',
            },
            '& .MuiTableCell-root:nth-of-type(2)': {
              paddingLeft: '8px !important',
            },
            '& .MuiTableCell-head': {
              bgcolor: 'grey.100',
              color: 'text.secondary',
              fontWeight: 500,
            },
            '& .MuiTableBody-root .MuiTableRow-root:last-child td': {
              borderBottom: 0,
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell scope='col' aria-label='选择账号' />
              <TableCell scope='col'>
                账号
              </TableCell>
              <TableCell scope='col' sx={{ width: '27%' }}>
                本站权限
              </TableCell>
              <TableCell scope='col' sx={{ width: { xs: '30%', sm: '29%' } }}>
                上次使用时间
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {list.map(user => {
              const selectable = isEligible(user) && !submitting;
              const isAdmin = user.role === ConstsUserRole.UserRoleAdmin;
              const member = siteMembers.get(user.id);
              const permission = isAdmin
                ? '超级管理员'
                : getSitePermissionLabel(member?.perms);
              return (
                <TableRow
                  key={user.id}
                  hover={selectable}
                  selected={selectedUserId === user.id}
                  onClick={
                    selectable && user.id
                      ? () => setSelectedUserId(user.id!)
                      : undefined
                  }
                  sx={{ cursor: selectable ? 'pointer' : 'default' }}
                >
                  <TableCell align='center'>
                    <Radio
                      name='wiki-site-admin'
                      size='small'
                      disabled={!selectable}
                      checked={selectedUserId === user.id}
                      onChange={() => setSelectedUserId(user.id!)}
                      slotProps={{
                        input: { 'aria-label': `选择账号 ${user.account}` },
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <Stack direction='row' alignItems='center' gap={1.25}>
                      <Avatar
                        aria-hidden
                        sx={{
                          width: 30,
                          height: 30,
                          flexShrink: 0,
                          display: { xs: 'none', sm: 'flex' },
                          bgcolor: isAdmin ? 'primary.main' : 'action.selected',
                          color: isAdmin ? 'primary.contrastText' : 'text.primary',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        {Array.from(user.account || '?')[0].toLocaleUpperCase()}
                      </Avatar>
                      <Ellipsis
                        sx={{ minWidth: 0, fontSize: 14, fontWeight: 500 }}
                      >
                        {user.account}
                      </Ellipsis>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size='small'
                      label={permission}
                      color={isAdmin ? 'primary' : 'default'}
                      variant={isAdmin || !member ? 'outlined' : 'filled'}
                      sx={{
                        maxWidth: '100%',
                        fontSize: 12,
                        '& .MuiChip-label': { px: 0.75 },
                      }}
                    />
                  </TableCell>
                  <TableCell
                    sx={{
                      color: 'text.secondary',
                      fontSize: 13,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {user.last_access
                      ? dayjs(user.last_access).format('YYYY-MM-DD HH:mm:ss')
                      : '从未使用'}
                  </TableCell>
                </TableRow>
              );
            })}
            {!list.length && (
              <TableRow>
                <TableCell
                  colSpan={4}
                  align='center'
                  sx={{ py: 3, color: 'text.secondary' }}
                >
                  {loading ? '正在加载账号…' : '暂无账号'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>
    </Modal>
  );
};

export default AddRole;
