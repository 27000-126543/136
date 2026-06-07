import React, { useState } from 'react';
import { Form, Input, Select, InputNumber, Button, Card, Space, message, Row, Col } from 'antd';
import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { taskApi } from '@/services/api';
import type { PublishTaskRequest } from '@/types';
import { getTaskTypeName } from '@/utils/format';
import { TaskType } from '@shared/types';

const PublishTask: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const handleSubmit = async (values: PublishTaskRequest) => {
    setLoading(true);
    try {
      await taskApi.publish(values);
      message.success('任务发布成功');
      navigate('/tasks');
    } catch {
      message.error('任务发布失败');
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
        <h1>发布任务</h1>
        <p style={{ color: '#999', margin: '8px 0 0 0' }}>
          发布新的门派任务，设置奖励吸引弟子完成
        </p>
      </div>

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            type: TaskType.ESCORT,
            difficulty: 3,
            duration: 3600,
            rewards: {
              exp: 1000,
              contribution: 100,
              silver: 500,
            },
          }}
          style={{ maxWidth: 800 }}
        >
          <Form.Item
            name="title"
            label="任务标题"
            rules={[
              { required: true, message: '请输入任务标题' },
              { min: 2, max: 50, message: '任务标题长度为2-50个字符' },
            ]}
          >
            <Input placeholder="请输入任务标题" size="large" />
          </Form.Item>

          <Form.Item
            name="description"
            label="任务描述"
            rules={[
              { required: true, message: '请输入任务描述' },
              { min: 10, max: 500, message: '任务描述长度为10-500个字符' },
            ]}
          >
            <Input.TextArea
              placeholder="请详细描述任务内容和要求"
              rows={4}
              showCount
              maxLength={500}
            />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item
                name="type"
                label="任务类型"
                rules={[{ required: true, message: '请选择任务类型' }]}
              >
                <Select placeholder="请选择任务类型" size="large">
                  {Object.values(TaskType).map((type) => (
                    <Select.Option key={type} value={type}>
                      {getTaskTypeName(type)}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item
                name="difficulty"
                label="难度等级"
                rules={[{ required: true, message: '请选择难度等级' }]}
              >
                <Select placeholder="请选择难度等级" size="large">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <Select.Option key={level} value={level}>
                      {level} 星 - {['简单', '普通', '困难', '噩梦', '地狱'][level - 1]}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item
                name="duration"
                label="任务时长（秒）"
                rules={[{ required: true, message: '请输入任务时长' }]}
              >
                <InputNumber
                  placeholder="任务时长"
                  min={60}
                  max={86400 * 7}
                  style={{ width: '100%' }}
                  size="large"
                />
              </Form.Item>
            </Col>
          </Row>

          <Card title="任务奖励" style={{ marginBottom: 24 }}>
            <Row gutter={16}>
              <Col xs={24} md={8}>
                <Form.Item
                  name={['rewards', 'exp']}
                  label="经验奖励"
                  rules={[{ required: true, message: '请输入经验奖励' }]}
                >
                  <InputNumber
                    placeholder="经验奖励"
                    min={0}
                    style={{ width: '100%' }}
                    size="large"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name={['rewards', 'contribution']}
                  label="贡献奖励"
                  rules={[{ required: true, message: '请输入贡献奖励' }]}
                >
                  <InputNumber
                    placeholder="贡献奖励"
                    min={0}
                    style={{ width: '100%' }}
                    size="large"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name={['rewards', 'silver']}
                  label="银两奖励"
                  rules={[{ required: true, message: '请输入银两奖励' }]}
                >
                  <InputNumber
                    placeholder="银两奖励"
                    min={0}
                    style={{ width: '100%' }}
                    size="large"
                  />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading} icon={<SaveOutlined />} size="large">
                发布任务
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

export default PublishTask;
