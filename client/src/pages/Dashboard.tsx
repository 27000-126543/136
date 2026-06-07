import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Progress, List, Tag, Button } from 'antd';
import {
  TeamOutlined,
  UserOutlined,
  BuildOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store';
import { sectApi, taskApi } from '@/services/api';
import { formatPower, formatSilver, formatRelativeTime, getTaskStatusColor, getTaskStatusName } from '@/utils/format';
import type { Sect, Task } from '@/types';
import Empty from '@/components/Common/Empty';
import Loading from '@/components/Common/Loading';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [sect, setSect] = useState<Sect | null>(null);
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        if (user?.sectId) {
          const sectData = await sectApi.getSect(user.sectId);
          setSect(sectData);
        }
        const tasksData = await taskApi.getMyTasks({ pageSize: 5 });
        setRecentTasks(tasksData.rows || []);
      } catch {
        console.error('Failed to fetch dashboard data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user?.sectId]);

  if (loading) {
    return <Loading />;
  }

  const stats = [
    {
      title: '门派成员',
      value: sect?.memberCount || 0,
      icon: <TeamOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
      color: '#1890ff',
    },
    {
      title: '门派战力',
      value: formatPower(sect?.totalPower || 0),
      icon: <TrophyOutlined style={{ fontSize: 24, color: '#722ed1' }} />,
      color: '#722ed1',
    },
    {
      title: '门派声望',
      value: sect?.reputation || 0,
      icon: <ThunderboltOutlined style={{ fontSize: 24, color: '#faad14' }} />,
      color: '#faad14',
    },
    {
      title: '门派等级',
      value: sect?.level || 1,
      icon: <BuildOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
      color: '#52c41a',
    },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>仪表盘</h1>
        <p style={{ color: '#999', margin: 0 }}>欢迎回来，{user?.username}！</p>
      </div>

      {!user?.sectId && (
        <Card style={{ marginBottom: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 16, marginBottom: 16 }}>
            您还没有加入任何门派
          </div>
          <Button.Group>
            <Button type="primary" onClick={() => navigate('/sect/create')}>
              创建门派
            </Button>
            <Button onClick={() => navigate('/sect/list')}>
              加入门派
            </Button>
          </Button.Group>
        </Card>
      )}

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
                    backgroundColor: `${stat.color}15`,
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

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card
            title="门派信息"
            extra={
              user?.sectId && (
                <Button type="link" onClick={() => navigate('/sect/my')}>
                  查看详情 <ArrowRightOutlined />
                </Button>
              )
            }
          >
            {sect ? (
              <div>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
                    {sect.name}
                  </div>
                  <div style={{ color: '#666', marginBottom: 16 }}>
                    {sect.description}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                    <Tag color="blue">{sect.style}</Tag>
                    <Tag color="green">{sect.purpose}</Tag>
                  </div>
                </div>
                <div>
                  <div style={{ marginBottom: 8 }}>
                    <span style={{ color: '#666' }}>声望：</span>
                    <Progress percent={sect.reputation} showInfo={false} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#666', fontSize: 12 }}>
                    <span>成员：{sect.memberCount}/{sect.maxMembers}</span>
                    <span>掌门：{sect.master?.nickname || '未知'}</span>
                  </div>
                </div>
              </div>
            ) : (
              <Empty title="暂无门派信息" description="请先加入或创建门派" />
            )}
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card
            title="最近任务"
            extra={
              <Button type="link" onClick={() => navigate('/tasks/my')}>
                查看全部 <ArrowRightOutlined />
              </Button>
            }
          >
            {recentTasks.length > 0 ? (
              <List
                dataSource={recentTasks}
                renderItem={(task) => (
                  <List.Item
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/tasks/${task.id}`)}
                  >
                    <List.Item.Meta
                      avatar={<UserOutlined />}
                      title={
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {task.title}
                          <Tag color={getTaskStatusColor(task.status)}>
                            {getTaskStatusName(task.status)}
                          </Tag>
                        </div>
                      }
                      description={
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>发布者：{task.publisherName}</span>
                          <span style={{ color: '#999' }}>{formatRelativeTime(task.createdAt)}</span>
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <Empty title="暂无任务" description="去任务大厅看看有什么任务吧" />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
