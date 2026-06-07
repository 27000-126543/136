import { Empty as AntEmpty, type EmptyProps } from 'antd';
import React from 'react';

interface CustomEmptyProps extends EmptyProps {
  title?: string;
  description?: string;
}

const Empty: React.FC<CustomEmptyProps> = ({
  title = '暂无数据',
  description = '这里什么都没有',
  ...props
}) => {
  return (
    <AntEmpty
      image={AntEmpty.PRESENTED_IMAGE_SIMPLE}
      description={
        <div>
          <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 8 }}>{title}</div>
          <div style={{ color: '#999' }}>{description}</div>
        </div>
      }
      {...props}
    />
  );
};

export default Empty;
