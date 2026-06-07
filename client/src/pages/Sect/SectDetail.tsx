import React, { useState, useEffect } from 'react';
import { Card, Descriptions, Tag, Button, Space, message, Statistic, Row, Col } from 'antd';
import { ArrowLeftOutlined, TeamOutlined, TrophyOutlined, ThunderboltOutlined, UpOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { sectApi } from '@/services/api';
import { formatPower, formatSilver, formatNumber, formatDateTime, getSectStyleName, getSectPurposeName } from '@/utils/format';
import type { Sect } from '@/types';
import Loading from '@/components/Common/Loading';
import { useAuthStore } from '@/store';
import { SectStyle, SectPurpose } from '@shared/types';

const SectDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [sect, setSect] = useState<Sect | null>(null);

  useEffect(() => {
    if (id) {
      fetchSectDetail(id);
    }
  }, [id]);

  const fetchSectDetail = async (sectId: string) => {
    setLoading(true);
    try {
      const data = await sectApi.getSect(sectId);
      setSect(data);
    } catch {
      message.error('获取门派详情失败');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!id) return;
    try {
      await sectApi.join(id);
      message.success('加入门派成功');
      navigate('/sect/my');
    } catch {
      message.error('加入门派失败');
    }
  };

  if (loading) {
    return <Loading />;
  }

  if (!sect) {
    return <div>门派不存在</div>;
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
      icon: <UpOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
    },
  ];

  return (
    <div>
      <div className="page-header">
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
          返回
        </Button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <h1 style={{ margin: 0 }}>{sect.name}</h1>
          <Space>
            <Tag color="blue" style={{ fontSize: 14, padding: '4px 12px' }}>
              {getSectStyleName(sect.style as SectStyle)}
            </Tag>
            <Tag color="green" style={{ fontSize: 14, padding: '4px 12px' }}>
              {getSectPurposeName(sect.purpose as SectPurpose)}
            </Tag>
          </Space>
        </div>
        <p style={{ color: '#999', margin: '8px 0 0 0' }}>{sect.description}</p>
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
        extra={
          !user?.sectId && (
            <Button type="primary" onClick={handleJoin}>
              加入门派
            </Button>
          )
        }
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
    </div>
  );
};

export default SectDetail;
