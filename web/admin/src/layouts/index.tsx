import { Box, Button, Stack, Typography } from '@mui/material';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '@/components/Header';
import Sidebar from '@/components/Sidebar';
import Card from '@/components/Card';
import CreateWikiModal from '@/components/CreateWikiModal';
import { getApiV1ModelList } from '@/request/Model';
import { getApiV1KnowledgeBaseList } from '@/request/KnowledgeBase';
import { getApiV1User } from '@/request/User';
import { useAppDispatch, useAppSelector } from '@/store';
import {
  setModelStatus,
  setModelList,
  setKbList,
  setKbId,
  setKbC,
  setUser,
} from '@/store/slices/config';
import { ConstsUserRole } from '@/request/types';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const useAuth = (hasAuth: boolean) => {
  const { pathname } = useLocation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const kb_id = useAppSelector(state => state.config.kb_id);
  const getModel = () => {
    return getApiV1ModelList().then(res => {
      // @ts-expect-error 类型不匹配
      const chat = res.find(it => it.type === 'chat') || null;
      // @ts-expect-error 类型不匹配
      const embedding = res.find(it => it.type === 'embedding') || null;
      // @ts-expect-error 类型不匹配
      const rerank = res.find(it => it.type === 'rerank') || null;
      const status = chat && embedding && rerank;
      dispatch(setModelStatus(status));
      dispatch(setModelList(res));
      return status;
    });
  };

  const getKbList = (id?: string) => {
    const kb_id = id || localStorage.getItem('kb_id') || '';
    return getApiV1KnowledgeBaseList().then(res => {
      dispatch(setKbList(res));
      if (res.find(item => item.id === kb_id)) {
        dispatch(setKbId(kb_id));
      } else {
        dispatch(setKbId(res[0]?.id || ''));
      }
      return res;
    });
  };

  const getUser = () => {
    return getApiV1User().then(res => {
      dispatch(setUser(res));
      return res;
    });
  };

  const initData = () => {
    getUser().then(user => {
      Promise.all([
        user.role === ConstsUserRole.UserRoleAdmin
          ? getModel()
          : Promise.resolve(null),
        getKbList(),
      ]).then(([modelStatus, kbList]) => {
        if (
          user.role === ConstsUserRole.UserRoleUser &&
          kbList.length === 0 &&
          pathname !== '/login'
        ) {
          navigate('/401', { replace: true });
        }
      });
    });
  };

  useEffect(() => {
    if (hasAuth) {
      initData();
    }
  }, [hasAuth]);
};

export const MainLayout = () => {
  useAuth(true);
  const dispatch = useAppDispatch();
  const { kbList, user } = useAppSelector(state => state.config);
  const showSetup =
    kbList?.length === 0 && user.role === ConstsUserRole.UserRoleAdmin;

  return (
    <>
      <Box
        sx={{
          position: 'relative',
          minWidth: '900px',
          minHeight: '100vh',
          fontSize: '16px',
          bgcolor: 'background.paper2',
        }}
      >
        <Sidebar />
        <Header />
        <Box
          sx={{
            pr: 2,
            width: 'calc(100% - 170px)',
            pt: '64px',
            ml: '170px',
            color: 'text.primary',
          }}
        >
          {showSetup ? (
            <Card sx={{ py: 8, px: 3 }}>
              <Stack spacing={2} alignItems='center'>
                <Typography variant='h6'>尚未创建 Wiki 站点</Typography>
                <Typography color='text.secondary'>
                  可以先在系统配置中管理模型和用户，准备好后再创建站点。
                </Typography>
                <Button
                  variant='contained'
                  onClick={() => dispatch(setKbC(true))}
                >
                  创建 Wiki 站点
                </Button>
              </Stack>
            </Card>
          ) : (
            <Outlet />
          )}
        </Box>
      </Box>
      <CreateWikiModal />
    </>
  );
};

export const NoSidebarHeaderLayout = ({
  hasAuth = false,
}: {
  hasAuth: boolean;
}) => {
  useAuth(hasAuth);
  return (
    <Box
      sx={{
        minWidth: '900px',
      }}
    >
      <Outlet />
    </Box>
  );
};
