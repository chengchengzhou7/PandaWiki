import HelpCenter from '@/assets/json/help-center.json';
import IconUpgrade from '@/assets/json/upgrade.json';
import LottieIcon from '@/components/LottieIcon';
import { DEVELOPMENT_VERSION } from '@/constant/version';
import { ConstsLicenseEdition } from '@/request/types';
import { Box, Stack, Tooltip } from '@mui/material';
import { useEffect, useState } from 'react';
import packageJson from '../../../package.json';
import AuthTypeModal from './AuthTypeModal';
import { useVersionInfo } from '@/hooks';

const Version = () => {
  const versionInfo = useVersionInfo();
  const isDevelopment =
    versionInfo.permission === ConstsLicenseEdition.LicenseEditionFree;
  const curVersion = isDevelopment
    ? DEVELOPMENT_VERSION
    : import.meta.env.VITE_APP_VERSION || packageJson.version;
  const [latestVersion, setLatestVersion] = useState<string | undefined>(
    undefined,
  );
  const [typeOpen, setTypeOpen] = useState(false);

  useEffect(() => {
    if (isDevelopment) return;
    const controller = new AbortController();
    fetch('https://release.baizhi.cloud/panda-wiki/version.txt', {
      signal: controller.signal,
    })
      .then(response => response.text())
      .then(data => setLatestVersion(data.trim()))
      .catch(error => {
        if (!controller.signal.aborted) {
          console.error(error);
          setLatestVersion('');
        }
      });
    return () => controller.abort();
  }, [isDevelopment]);

  const publishedVersion = isDevelopment ? undefined : latestVersion;
  const showUpdate =
    publishedVersion !== undefined && publishedVersion !== `v${curVersion}`;

  return (
    <>
      <Stack
        justifyContent={'center'}
        gap={0.5}
        sx={{
          borderTop: '1px solid',
          borderColor: 'divider',
          pt: 2,
          mt: 1,
          cursor: 'pointer',
          color: 'text.primary',
          fontSize: 12,
        }}
        onClick={() => setTypeOpen(true)}
      >
        <Stack direction={'row'} alignItems='center' gap={0.5}>
          <Box sx={{ width: 30, color: 'text.tertiary' }}>型号</Box>
          <img src={versionInfo.image} style={{ height: 13, marginTop: -1 }} />
          {versionInfo.label}
        </Stack>
        <Stack direction={'row'} gap={0.5}>
          <Box sx={{ width: 30, color: 'text.tertiary' }}>版本</Box>
          <Box sx={{ whiteSpace: 'nowrap' }}>{curVersion}</Box>
          {showUpdate && (
            <Tooltip
              placement='top'
              arrow
              title={
                publishedVersion === ''
                  ? '无法获取最新版本'
                  : '检测到新版本，点击查看'
              }
            >
              <Box>
                <LottieIcon
                  id='version'
                  src={publishedVersion === '' ? HelpCenter : IconUpgrade}
                  style={{ width: 16, height: 16 }}
                />
              </Box>
            </Tooltip>
          )}
        </Stack>
      </Stack>
      <AuthTypeModal
        open={typeOpen}
        onClose={() => setTypeOpen(false)}
        latestVersion={publishedVersion}
        curVersion={curVersion}
      />
    </>
  );
};

export default Version;
