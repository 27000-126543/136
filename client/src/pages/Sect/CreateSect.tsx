import React, { useState } from 'react';
import { Form, Input, Select, Button, Card, message, Space } from 'antd';
import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { sectApi } from '@/services/api';
import type { CreateSectRequest } from '@/types';
import { getSectStyleName, getSectPurposeName } from '@/utils/format';
import { SectStyle, SectPurpose } from '@shared/types';

const CreateSect: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const handleSubmit = async (values: CreateSectRequest) => {
    setLoading(true);
    try {
      await sectApi.create(values);
      message.success('创建门派成功');
      navigate('/sect/my');
    } catch {
      message.error('创建门派失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
          返回
        </Button>
        <h1>创建门派</h1>
        <p style={{ color: '#999', margin: '8px 0 0 0' }}>创建属于您自己的门派，开启武侠之旅</p>
      </div>

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{ style: SectStyle.SHAOLIN, purpose: SectPurpose.JUSTICE }}
          style={{ maxWidth: 600 }}
        >
          <Form.Item
            name="name"
            label="门派名称"
            rules={[
              { required: true, message: '请输入门派名称' },
              { min: 2, max: 20, message: '门派名称长度为2-20个字符' },
            ]}
          >
            <Input placeholder="请输入门派名称" size="large" />
          </Form.Item>

          <Form.Item
            name="description"
            label="门派描述"
            rules={[
              { required: true, message: '请输入门派描述' },
              { min: 10, max: 500, message: '门派描述长度为10-500个字符' },
            ]}
          >
            <Input.TextArea
              placeholder="请输入门派描述，介绍您的门派宗旨和特色"
              rows={4}
              showCount
              maxLength={500}
            />
          </Form.Item>

          <Form.Item
            name="style"
            label="门派风格"
            rules={[{ required: true, message: '请选择门派风格' }]}
          >
            <Select placeholder="请选择门派风格" size="large">
              {Object.values(SectStyle).map((style) => (
                <Select.Option key={style} value={style}>
                  {getSectStyleName(style)}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="purpose"
            label="门派宗旨"
            rules={[{ required: true, message: '请选择门派宗旨' }]}
          >
            <Select placeholder="请选择门派宗旨" size="large">
              {Object.values(SectPurpose).map((purpose) => (
                <Select.Option key={purpose} value={purpose}>
                  {getSectPurposeName(purpose)}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading} icon={<SaveOutlined />} size="large">
                创建门派
              </Button>
              <Button size="large" onClick={() => navigate(-1)}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default CreateSect;
