import { Modal, type ModalProps } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import React from 'react';

interface ConfirmModalProps extends Omit<ModalProps, 'open' | 'onOk' | 'onCancel'> {
  open: boolean;
  title: string;
  content?: React.ReactNode;
  okText?: string;
  cancelText?: string;
  onOk: () => void | Promise<void>;
  onCancel: () => void;
  danger?: boolean;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  content,
  okText = '确定',
  cancelText = '取消',
  onOk,
  onCancel,
  danger = false,
  ...props
}) => {
  return (
    <Modal
      title={
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ExclamationCircleOutlined style={{ color: danger ? '#ff4d4f' : '#faad14' }} />
          {title}
        </span>
      }
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      okText={okText}
      cancelText={cancelText}
      okButtonProps={{ danger }}
      centered
      {...props}
    >
      {content}
    </Modal>
  );
};

export default ConfirmModal;
