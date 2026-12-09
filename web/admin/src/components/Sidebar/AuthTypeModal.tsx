import { getApiV1License, deleteApiV1License } from '@/request/pro/License';
import HelpCenter from '@/assets/json/help-center.json';
import error from '@/assets/json/error.json';
import IconUpgrade from '@/assets/json/upgrade.json';
import { useVersionInfo } from '@/hooks';
import { useAppDispatch, useAppSelector } from '@/store';
import { setLicense } from '@/store/slices/config';
import { Box, Button, Stack } from '@mui/material';
import { message, Modal } from '@ctzhian/ui';
import dayjs from 'dayjs';
import { useState } from 'react';
import LottieIcon from '../LottieIcon';
import { ConstsLicenseEdition } from '@/request/types';

interface AuthTypeModalProps {
  open: boolean;
  onClose: () => void;
  curVersion: string;
  latestVersion?: string;
}

const AuthTypeModal = ({
  open,
  onClose,
  curVersion,
  latestVersion,
}: AuthTypeModalProps) => {
  const dispatch = useAppDispatch();
  const { license } = useAppSelector(state => state.config);

  const [unbindLoading, setUnbindLoading] = useState(false);

  const versionInfo = useVersionInfo();

  const handleUnbind = () => {
    Modal.confirm({
      title: '确认解绑授权',
      content: '解绑后将回到开发版，确定要解绑当前授权吗？',
      onOk: () => {
        setUnbindLoading(true);
        deleteApiV1License()
          .then(() => {
            message.success('解绑成功');
            getApiV1License()
              .then(res => {
                dispatch(setLicense(res));
              })
              .catch(() => {
                message.error('授权信息刷新失败，请手动刷新页面');
              });
          })
          .catch(() => {
            message.error('解绑失败，请重试');
          })
          .finally(() => {
            setUnbindLoading(false);
          });
      },
    });
  };

  return (
    <Modal
      open={open}
      footer={null}
      title='关于 PandaWiki'
      onCancel={onClose}
    >
      <Stack gap={1} sx={{ fontSize: 14, lineHeight: '32px' }}>
        <Stack direction={'row'} alignItems={'center'}>
          <Box sx={{ width: 120, flexShrink: 0 }}>当前版本</Box>
          <Stack direction={'row'} alignItems={'center'} gap={2}>
            <Box sx={{ fontWeight: 700, minWidth: 50 }}>{curVersion}</Box>
            {latestVersion !== undefined &&
              (latestVersion === `v${curVersion}` ? (
                <Box sx={{ color: 'text.tertiary', fontSize: 12 }}>
                  已是最新版本，无需更新
                </Box>
              ) : (
                <Button
                  size='small'
                  startIcon={
                    <Box>
                      <LottieIcon
                        id='version'
                        src={latestVersion === '' ? HelpCenter : IconUpgrade}
                        style={{ width: 16, height: 16, display: 'flex' }}
                      />
                    </Box>
                  }
                  onClick={() => {
                    window.open(
                      'https://pandawiki.docs.baizhi.cloud/node/01971615-05b8-7924-9af7-15f73784f893',
                    );
                  }}
                >
                  立即更新
                </Button>
              ))}
          </Stack>
        </Stack>
        <Stack direction={'row'} alignItems={'center'}>
          <Box sx={{ width: 120, flexShrink: 0 }}>产品型号</Box>
          <Stack direction={'row'} alignItems={'center'} gap={2}>
            <Box sx={{ minWidth: 50 }}>{versionInfo.label}</Box>
            {license.edition !== ConstsLicenseEdition.LicenseEditionFree && (
              <Button
                size='small'
                loading={unbindLoading}
                startIcon={
                  <LottieIcon
                    id='unbind'
                    src={error}
                    style={{ width: 16, height: 16, display: 'flex' }}
                  />
                }
                onClick={handleUnbind}
              >
                解绑授权
              </Button>
            )}
          </Stack>
        </Stack>
        {license.edition! !== ConstsLicenseEdition.LicenseEditionFree && (
          <Box>
            <Stack direction={'row'} alignItems={'center'}>
              <Box sx={{ width: 120, flexShrink: 0 }}>授权时间</Box>
              <Box>
                {dayjs.unix(license.started_at!).format('YYYY-MM-DD')}
              </Box>
              <Box sx={{ mx: 1 }}>~</Box>
              <Box>
                {dayjs.unix(license.expired_at!).format('YYYY-MM-DD')}
              </Box>
            </Stack>
            {dayjs.unix(license.expired_at!).diff(dayjs(), 'day') < 0 && (
              <Box
                sx={{
                  color: 'error.main',
                  ml: '120px',
                  fontSize: 13,
                  mt: -1,
                }}
              >
                授权已到期
              </Box>
            )}
          </Box>
        )}
      </Stack>
    </Modal>
  );
};

export default AuthTypeModal;
