import { ConstsUserKBPermission } from '@/request/types';

export const getSitePermissionLabel = (permission?: ConstsUserKBPermission) => {
  switch (permission) {
    case ConstsUserKBPermission.UserKBPermissionFullControl:
      return '完全控制';
    case ConstsUserKBPermission.UserKBPermissionDocManage:
      return '文档管理（旧权限）';
    case ConstsUserKBPermission.UserKBPermissionDataOperate:
      return '数据运营（旧权限）';
    default:
      return '未授权';
  }
};
