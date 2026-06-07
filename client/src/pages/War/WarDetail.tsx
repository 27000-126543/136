import React, { useState, useEffect } from 'react';
import { Card, Descriptions, Tag, Button, Space, Row, Col, Statistic, Progress, message } from 'antd';
import { ArrowLeftOutlined, RocketOutlined, TrophyOutlined, TeamOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { warApi } from '@/services/api';
import { formatNumber, formatDuration, formatDateTime, getWarStatusName, getWarStatusColor } from '@/utils/format';
import type { War } from '@/types';
import Loading from '@/components/Common/Loading';
import { WarStatus } from '@shared/types';

const WarDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [war, setWar] = useState<War | null>(null);

  const fetchWar = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await warApi.getWar(id);
      setWar(data);
    } catch {
      message.error('获取战斗详情失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWar();
  }, [id]);

  const handleAccept = async () => {
    if (!id) return;
    try {
      const data = await warApi.accept(id);
      setWar(data);
      message.success('接受宣战成功');
    } catch {
      message.error('接受宣战失败');
    }
  };

  if (loading || !war) {
    return <Loading fullScreen />;
  }

  const progress = war.duration > 0 ? (war.elapsedTime / war.duration) * 100 : 0;

  const stats = [
    {
      title: '战斗状态',
      value: getWarStatusName(war.status),
      icon: <RocketOutlined style={{ fontSize: 24, color: getWarStatusColor(war.status) }} />,
    },
    {
      title: '战斗时长',
      value: formatDuration(war.duration),
      icon: <ClockCircleOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
    },
    {
      title: '已进行',
      value: formatDuration(war.elapsedTime),
      icon: <ClockCircleOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
    },
    {
      title: '总击杀',
      value: formatNumber(war.attackerKills + war.defenderKills),
      icon: <TrophyOutlined style={{ fontSize: 24, color: '#faad14' }} />,
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
          返回
        </Button>
        <h2 style={{ margin: 0 }}>战斗详情</h2>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]}>
          {stats.map((stat, index) => (
            <Col xs={24} sm={12} md={6} key={index}>
              <Card size="small">
                <Statistic
                  title={stat.title}
                  value={stat.value}
                  prefix={stat.icon}
                />
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      <Card title="对战双方" style={{ marginBottom: 16 }}>
        <Row align="middle" gutter={[16, 16]}>
          <Col xs={24} sm={10}>
            <Card>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 8 }}>
                  {war.attackerName}
                </div>
                <div style={{ marginBottom: 16 }}>
                  <Tag color="red">攻方</Tag>
                </div>
                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Statistic title="战力" value={formatNumber(war.attackerPower)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="击杀" value={formatNumber(war.attackerKills)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="死亡" value={formatNumber(war.attackerDeaths)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="得分" value={formatNumber(war.attackerScore)} />
                  </Col>
                </Row>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={4} style={{ textAlign: 'center', alignSelf: 'center' }}>
            <RocketOutlined style={{ fontSize: 32, color: '#ff4d4f' }} />
            <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
              {war.status === WarStatus.FIGHTING ? '战斗中' : war.status === WarStatus.FINISHED ? '已结束' : '准备中'}
            </div>
          </Col>
          <Col xs={24} sm={10}>
            <Card>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 8 }}>
                  {war.defenderName}
                </div>
                <div style={{ marginBottom: 16 }}>
                  <Tag color="blue">守方</Tag>
                </div>
                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Statistic title="战力" value={formatNumber(war.defenderPower)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="击杀" value={formatNumber(war.defenderKills)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="死亡" value={formatNumber(war.defenderDeaths)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="得分" value={formatNumber(war.defenderScore)} />
                  </Col>
                </Row>
              </div>
            </Card>
          </Col>
        </Row>
      </Card>

      {war.status === WarStatus.FIGHTING && (
        <Card title="战斗进度" style={{ marginBottom: 16 }}>
          <Progress percent={progress} status="active" />
          <div style={{ marginTop: 8, textAlign: 'center', color: '#999' }}>
            预计剩余时间: {formatDuration(Math.max(0, war.duration - war.elapsedTime))}
          </div>
        </Card>
      )}

      <Card title="战斗信息">
        <Descriptions column={2}>
          <Descriptions.Item label="战斗ID">{war.id}</Descriptions.Item>
          <Descriptions.Item label="战斗状态">
            <Tag color={getWarStatusColor(war.status)}>{getWarStatusName(war.status)}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="开始时间">{formatDateTime(war.startTime)}</Descriptions.Item>
          <Descriptions.Item label="结束时间">{war.endTime ? formatDateTime(war.endTime) : '-'}</Descriptions.Item>
          {war.status === WarStatus.FINISHED && (
            <>
              <Descriptions.Item label="获胜方" span={2}>
                <Space>
                  <TrophyOutlined style={{ color: '#faad14' }} />
                  <span style={{ fontWeight: 'bold' }}>{war.winnerName || '平局'}</span>
                </Space>
              </Descriptions.Item>
            </>
          )}
          <Descriptions.Item label="参战人数" span={2}>
            <Space>
              <TeamOutlined />
              攻方 {war.attackerParticipants} 人 | 守方 {war.defenderParticipants} 人
            </Space>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {war.status === WarStatus.PREPARING && (
        <div style={{ marginTop: 16, textAlign: 'center' }}>
          <Space>
            <Button type="primary" size="large" onClick={handleAccept}>
              接受宣战
            </Button>
            <Button size="large">
              拒绝
            </Button>
          </Space>
        </div>
      )}

      {war.status === WarStatus.FINISHED && (
        <div style={{ marginTop: 16, textAlign: 'center' }}>
          <Button type="primary" size="large" onClick={() => navigate(`/wars/${war.id}/report`)}>
            查看战报
          </Button>
        </div>
      )}
    </div>
  );
};

export default WarDetail;
