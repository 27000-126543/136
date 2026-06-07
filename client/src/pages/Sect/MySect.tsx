import React, { useState, useEffect } from 'react';
import { Card, Descriptions, Tag, Button, Space, message, Statistic, Row, Col, Table, Progress } from 'antd';
import { TeamOutlined, TrophyOutlined, ThunderboltOutlined, UserOutlined, LogoutOutlined, EyeOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { sectApi, discipleApi, buildingApi } from '@/services/api';
import { formatPower, formatSilver, formatNumber, formatDateTime, getRoleName, getSectStyleName, getSectPurposeName, getDiscipleStatusName, getDiscipleStatusColor } from '@/utils/format';
import type { Sect, Disciple, Building } from '@/types';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import ConfirmModal from '@/components/Common/ConfirmModal';
import { useAuthStore } from '@/store';
import type { ColumnsType } from 'antd/es/table';
import { SectStyle, SectPurpose } from '@shared/types';

const MySect: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [sect, setSect] = useState<Sect | null>(null);
  const [disciples, setDisciples] = useState<Disciple[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [leaveModalVisible, setLeaveModalVisible] = useState(false);

  useEffect(() => {
    if (user?.sectId) {
      fetchData();
    }
  }, [user?.sectId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sectData, disciplesData, buildingsData] = await Promise.all([
        sectApi.getMySect(),
        discipleApi.getMyDisciples({ pageSize: 10 }),
        buildingApi.getMyBuildings(),
      ]);
      setSect(sectData);
      setDisciples(disciplesData.items);
      setBuildings(buildingsData);
    } catch {
      message.error('获取门派信息失败');
    } finally {
      setLoading(false);
    }
  };

  const handleLeave = async () => {
    try {
      await sectApi.leave();
      message.success('已退出门派');
      setLeaveModalVisible(false);
      navigate('/sect/list');
    } catch {
      message.error('退出门派失败');
    }
  };

  const discipleColumns: ColumnsType<Disciple> = [
    {
      title: '弟子名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string) => (
        <Space>
          <UserOutlined />
          <span>{text}</span>
        </Space>
      ),
    },
    {
      title: '等级',
      dataIndex: 'level',
      key: 'level',
    },
    {
      title: '战力',
      dataIndex: 'power',
      key: 'power',
      render: (power: number) => formatPower(power),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={getDiscipleStatusColor(status)}>
          {getDiscipleStatusName(status)}
        </Tag>
      ),
    },
    {
      title: '经验',
      key: 'exp',
      render: (_, record) => (
        <Progress
          percent={Math.round((record.exp / record.maxExp) * 100)}
          size="small"
          style={{ width: 120 }}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/disciples/${record.id}`)}
        >
          详情
        </Button>
      ),
    },
  ];

  if (!user?.sectId) {
    return (
      <Card style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty title="您还没有加入任何门派" description="请先加入或创建一个门派" />
        <Space style={{ marginTop: 16 }}>
          <Button type="primary" onClick={() => navigate('/sect/create')}>
            创建门派
          </Button>
          <Button onClick={() => navigate('/sect/list')}>
            加入门派
          </Button>
        </Space>
      </Card>
    );
  }

  if (loading) {
    return <Loading />;
  }

  if (!sect) {
    return <div>门派信息加载失败</div>;
  }

  const stats = [
    {
      title: '成员数',
      value: `${formatNumber(sect.memberCount)} / ${sect.maxMembers}`,
      icon: <TeamOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
    },
    {
      title: '总战力',
      value: formatPower(sect.power),
      icon: <TrophyOutlined style={{ fontSize: 24, color: '#722ed1' }} />,
    },
    {
      title: '银两',
      value: formatSilver(sect.silver),
      icon: <ThunderboltOutlined style={{ fontSize: 24, color: '#faad14' }} />,
    },
    {
      title: '等级',
      value: sect.level,
      icon: <UserOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
    },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <h1 style={{ margin: 0 }}>{sect.name}</h1>
            <Space>
              <Tag color="blue" style={{ fontSize: 14, padding: '4px 12px' }}>
                {getSectStyleName(sect.style as SectStyle)}
              </Tag>
              <Tag color="green" style={{ fontSize: 14, padding: '4px 12px' }}>
                {getSectPurposeName(sect.purpose as SectPurpose)}
              </Tag>
              <Tag color="purple">{getRoleName(user?.role || 'member')}</Tag>
            </Space>
          </div>
          <p style={{ color: '#999', margin: '8px 0 0 0' }}>{sect.description}</p>
        </div>
        <Button
          danger
          icon={<LogoutOutlined />}
          onClick={() => setLeaveModalVisible(true)}
        >
          退出门派
        </Button>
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

      <Card
        title="门派信息"
        style={{ marginBottom: 24 }}
      >
        <Descriptions column={2} bordered>
          <Descriptions.Item label="掌门">{sect.leaderName}</Descriptions.Item>
          <Descriptions.Item label="声望">{sect.reputation}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{formatDateTime(sect.createdAt)}</Descriptions.Item>
          <Descriptions.Item label="更新时间">{formatDateTime(sect.updatedAt)}</Descriptions.Item>
          <Descriptions.Item label="门派描述" span={2}>
            {sect.description}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card
            title="弟子列表"
            extra={
              <Button type="link" onClick={() => navigate('/disciples')}>
                查看全部 <ArrowRightOutlined />
              </Button>
            }
          >
            <Table
              columns={discipleColumns}
              dataSource={disciples}
              rowKey="id"
              pagination={false}
              size="small"
              locale={{ emptyText: <Empty title="暂无弟子" description="快去招募弟子吧" /> }}
            />
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card
            title="门派建筑"
            extra={
              <Button type="link" onClick={() => navigate('/buildings')}>
                查看全部 <ArrowRightOutlined />
              </Button>
            }
          >
            {buildings.length > 0 ? (
              <Space direction="vertical" style={{ width: '100%' }}>
                {buildings.map((building) => (
                  <Card
                    key={building.id}
                    size="small"
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/buildings/${building.id}`)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 500 }}>{building.name}</div>
                        <div style={{ color: '#666', fontSize: 12 }}>等级 {building.level}</div>
                      </div>
                      <Progress
                        percent={Math.round((building.contribution / building.upgradeCost) * 100)}
                        size="small"
                        style={{ width: 100 }}
                      />
                    </div>
                  </Card>
                ))}
              </Space>
            ) : (
              <Empty title="暂无建筑" description="快去建设门派建筑吧" />
            )}
          </Card>
        </Col>
      </Row>

      <ConfirmModal
        open={leaveModalVisible}
        title="确定要退出门派吗？"
        content="退出门派后，您的门派贡献和职位将被清除，确定要退出吗？"
        onOk={handleLeave}
        onCancel={() => setLeaveModalVisible(false)}
        danger
        okText="确定退出"
      />
    </div>
  );
};

export default MySect;
