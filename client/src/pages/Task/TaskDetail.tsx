import React, { useState, useEffect } from 'react';
import { Card, Descriptions, Tag, Button, Space, Row, Col, Statistic, Progress, message, InputNumber } from 'antd';
import { ArrowLeftOutlined, ThunderboltOutlined, TrophyOutlined, DollarOutlined, UserOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { taskApi } from '@/services/api';
import { formatNumber, formatDuration, formatDateTime, getTaskTypeName, getTaskStatusName, getTaskStatusColor } from '@/utils/format';
import type { Task } from '@/types';
import Loading from '@/components/Common/Loading';
import ConfirmModal from '@/components/Common/ConfirmModal';
import { TaskStatus, TaskType } from '@shared/types';

const TaskDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [task, setTask] = useState<Task | null>(null);
  const [progressValue, setProgressValue] = useState<number | null>(0);
  const [progressModalVisible, setProgressModalVisible] = useState(false);
  const [completeModalVisible, setCompleteModalVisible] = useState(false);

  useEffect(() => {
    if (id) {
      fetchTaskDetail(id);
    }
  }, [id]);

  const fetchTaskDetail = async (taskId: string) => {
    setLoading(true);
    try {
      const data = await taskApi.getTask(taskId);
      setTask(data);
      setProgressValue(data.progress);
    } catch {
      message.error('获取任务详情失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!id) return;
    try {
      const data = await taskApi.accept(id, '');
      setTask(data);
      message.success('接受任务成功');
    } catch {
      message.error('接受任务失败');
    }
  };

  const handleUpdateProgress = async () => {
    if (!id || progressValue === null) return;
    try {
      const data = await taskApi.updateProgress(id, progressValue);
      setTask(data);
      message.success('进度更新成功');
      setProgressModalVisible(false);
    } catch {
      message.error('进度更新失败');
    }
  };

  const handleComplete = async () => {
    if (!id) return;
    try {
      const data = await taskApi.complete(id);
      setTask(data);
      message.success('任务完成，获得奖励！');
      setCompleteModalVisible(false);
    } catch {
      message.error('任务提交失败');
    }
  };

  if (loading) {
    return <Loading />;
  }

  if (!task) {
    return <div>任务不存在</div>;
  }

  const stats = [
    {
      title: '经验奖励',
      value: formatNumber(task.rewards.exp),
      icon: <TrophyOutlined style={{ fontSize: 24, color: '#722ed1' }} />,
    },
    {
      title: '贡献奖励',
      value: formatNumber(task.rewards.contribution),
      icon: <ThunderboltOutlined style={{ fontSize: 24, color: '#faad14' }} />,
    },
    {
      title: '银两奖励',
      value: formatNumber(task.rewards.silver),
      icon: <DollarOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
    },
    {
      title: '任务时长',
      value: formatDuration(task.duration),
      icon: <UserOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
    },
  ];

  const canAccept = task.status === TaskStatus.PUBLISHED;
  const canUpdateProgress = task.status === TaskStatus.ACCEPTED || task.status === TaskStatus.IN_PROGRESS;
  const canComplete = task.status === TaskStatus.IN_PROGRESS && task.progress >= task.maxProgress;

  return (
    <div>
      <div className="page-header">
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
          返回
        </Button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <h1 style={{ margin: 0 }}>{task.title}</h1>
          <Tag color={getTaskStatusColor(task.status)} style={{ fontSize: 14, padding: '4px 12px' }}>
            {getTaskStatusName(task.status)}
          </Tag>
          <Tag color="blue">{getTaskTypeName(task.type as TaskType)}</Tag>
        </div>
        <p style={{ color: '#999', margin: '8px 0 0 0' }}>{task.description}</p>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {stats.map((stat, index) => (
          <Col xs={12} md={6} key={index}>
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#f0f5ff',
                  }}
                >
                  {stat.icon}
                </div>
                <Statistic title={stat.title} value={stat.value as string} />
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card title="任务进度" style={{ marginBottom: 24 }}>
        <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
          <span>当前进度</span>
          <span>{task.progress} / {task.maxProgress}</span>
        </div>
        <Progress
          percent={Math.round((task.progress / task.maxProgress) * 100)}
          strokeColor={{ from: '#108ee9', to: '#87d068' }}
        />
        <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
          {canUpdateProgress && (
            <Button
              type="primary"
              onClick={() => setProgressModalVisible(true)}
            >
              更新进度
            </Button>
          )}
          {canComplete && (
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              onClick={() => setCompleteModalVisible(true)}
            >
              提交任务
            </Button>
          )}
          {canAccept && (
            <Button type="primary" onClick={handleAccept}>
              接受任务
            </Button>
          )}
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card title="任务信息">
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="任务类型">{getTaskTypeName(task.type as TaskType)}</Descriptions.Item>
              <Descriptions.Item label="难度等级">
                {[...Array(5)].map((_, i) => (
                  <span
                    key={i}
                    style={{ color: i < task.difficulty ? '#faad14' : '#d9d9d9' }}
                  >
                    ★
                  </span>
                ))}
              </Descriptions.Item>
              <Descriptions.Item label="发布者">{task.publisherName}</Descriptions.Item>
              <Descriptions.Item label="接受者">
                {task.acceptorName || '尚未接受'}
              </Descriptions.Item>
              <Descriptions.Item label="截止时间">
                {formatDateTime(task.deadline)}
              </Descriptions.Item>
              <Descriptions.Item label="发布时间">
                {formatDateTime(task.createdAt)}
              </Descriptions.Item>
              <Descriptions.Item label="任务描述" span={1}>
                {task.description}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card title="任务奖励">
            <Row gutter={[8, 8]}>
              <Col span={8}>
                <Card size="small" style={{ textAlign: 'center' }}>
                  <TrophyOutlined style={{ fontSize: 24, color: '#722ed1', marginBottom: 4 }} />
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>经验</div>
                  <div style={{ fontSize: 18, fontWeight: 600 }}>
                    {formatNumber(task.rewards.exp)}
                  </div>
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small" style={{ textAlign: 'center' }}>
                  <ThunderboltOutlined style={{ fontSize: 24, color: '#faad14', marginBottom: 4 }} />
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>贡献</div>
                  <div style={{ fontSize: 18, fontWeight: 600 }}>
                    {formatNumber(task.rewards.contribution)}
                  </div>
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small" style={{ textAlign: 'center' }}>
                  <DollarOutlined style={{ fontSize: 24, color: '#52c41a', marginBottom: 4 }} />
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>银两</div>
                  <div style={{ fontSize: 18, fontWeight: 600 }}>
                    {formatNumber(task.rewards.silver)}
                  </div>
                </Card>
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>

      <ConfirmModal
        open={progressModalVisible}
        title="更新任务进度"
        content={
          <div>
            <p style={{ marginBottom: 16 }}>请输入当前任务进度：</p>
            <InputNumber
              min={task.progress}
              max={task.maxProgress}
              value={progressValue}
              onChange={setProgressValue}
              style={{ width: '100%' }}
            />
            <p style={{ marginTop: 16, color: '#666' }}>
              当前进度：{task.progress} / {task.maxProgress}
            </p>
          </div>
        }
        onOk={handleUpdateProgress}
        onCancel={() => setProgressModalVisible(false)}
        okText="确认更新"
      />

      <ConfirmModal
        open={completeModalVisible}
        title="提交任务"
        content={
          <div>
            <p>确定要提交任务吗？</p>
            <p style={{ color: '#666' }}>
              提交后将获得以下奖励：
              <br />
              经验: {formatNumber(task.rewards.exp)}
              <br />
              贡献: {formatNumber(task.rewards.contribution)}
              <br />
              银两: {formatNumber(task.rewards.silver)}
            </p>
          </div>
        }
        onOk={handleComplete}
        onCancel={() => setCompleteModalVisible(false)}
        okText="确认提交"
      />
    </div>
  );
};

export default TaskDetail;
