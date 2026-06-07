import React, { useState, useEffect } from 'react';
import { Card, Descriptions, Tag, Button, Space, Row, Col, Statistic, List, message } from 'antd';
import { ArrowLeftOutlined, TrophyOutlined, UserOutlined, RocketOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { warApi } from '@/services/api';
import { formatNumber, formatDateTime, formatDuration } from '@/utils/format';
import type { WarReport } from '@/types';
import Loading from '@/components/Common/Loading';

const WarReport: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<WarReport | null>(null);

  const fetchReport = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await warApi.getReport(id);
      setReport(data);
    } catch {
      message.error('获取战报失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [id]);

  if (loading || !report) {
    return <Loading fullScreen />;
  }

  const allParticipants = [
    ...report.participants.attacker.map(p => ({ ...p, sectId: report.attackerSectId, sectName: report.attackerName })),
    ...report.participants.defender.map(p => ({ ...p, sectId: report.defenderSectId, sectName: report.defenderName })),
  ].sort((a, b) => b.kills - a.kills).slice(0, 10);

  const winnerName = report.winner === 'attacker' ? report.attackerName : report.winner === 'defender' ? report.defenderName : '平局';

  const stats = [
    {
      title: '战斗总时长',
      value: formatDuration(report.duration),
      icon: <ThunderboltOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
    },
    {
      title: '总击杀',
      value: formatNumber(report.totalKills),
      icon: <RocketOutlined style={{ fontSize: 24, color: '#ff4d4f' }} />,
    },
    {
      title: '总死亡',
      value: formatNumber(report.totalDeaths),
      icon: <UserOutlined style={{ fontSize: 24, color: '#faad14' }} />,
    },
    {
      title: '获胜方',
      value: winnerName,
      icon: <TrophyOutlined style={{ fontSize: 24, color: '#faad14' }} />,
    },
  ];

  const attackerKills = report.participants.attacker.reduce((sum, p) => sum + p.kills, 0);
  const defenderKills = report.participants.defender.reduce((sum, p) => sum + p.kills, 0);
  const attackerDeaths = report.participants.attacker.reduce((sum, p) => sum + p.deaths, 0);
  const defenderDeaths = report.participants.defender.reduce((sum, p) => sum + p.deaths, 0);

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
          返回
        </Button>
        <h2 style={{ margin: 0 }}>战斗报告</h2>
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
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={10}>
            <Card>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 8 }}>
                  {report.attackerName}
                </div>
                <div style={{ marginBottom: 16 }}>
                  <Tag color={report.winner === 'attacker' ? 'gold' : 'red'}>
                    {report.winner === 'attacker' ? '胜利' : '失败'}
                  </Tag>
                </div>
                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Statistic title="战力加成" value={formatNumber(report.attackerAdvantage)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="击杀" value={formatNumber(attackerKills)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="死亡" value={formatNumber(attackerDeaths)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="得分" value={formatNumber(report.attackerScore)} />
                  </Col>
                </Row>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={4} style={{ textAlign: 'center' }}>
            <RocketOutlined style={{ fontSize: 32, color: '#ff4d4f' }} />
          </Col>
          <Col xs={24} sm={10}>
            <Card>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 8 }}>
                  {report.defenderName}
                </div>
                <div style={{ marginBottom: 16 }}>
                  <Tag color={report.winner === 'defender' ? 'gold' : 'red'}>
                    {report.winner === 'defender' ? '胜利' : '失败'}
                  </Tag>
                </div>
                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Statistic title="战力加成" value={formatNumber(report.defenderAdvantage)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="击杀" value={formatNumber(defenderKills)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="死亡" value={formatNumber(defenderDeaths)} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="得分" value={formatNumber(report.defenderScore)} />
                  </Col>
                </Row>
              </div>
            </Card>
          </Col>
        </Row>
      </Card>

      <Card title="战斗基本信息" style={{ marginBottom: 16 }}>
        <Descriptions column={2}>
          <Descriptions.Item label="战斗ID">{report.warId}</Descriptions.Item>
          <Descriptions.Item label="开始时间">{formatDateTime(report.startTime)}</Descriptions.Item>
          <Descriptions.Item label="结束时间">{formatDateTime(report.endTime)}</Descriptions.Item>
          <Descriptions.Item label="参战人数" span={2}>
            攻方 {report.participants.attacker.length} 人 | 守方 {report.participants.defender.length} 人
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="击杀榜">
        <List
          dataSource={allParticipants}
          renderItem={(player, index) => (
            <List.Item key={player.discipleId}>
              <List.Item.Meta
                avatar={
                  <div style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: index < 3 ? '#faad14' : '#1890ff',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 'bold',
                  }}>
                    {index + 1}
                  </div>
                }
                title={
                  <Space>
                    <span>{player.discipleName}</span>
                    <Tag color={player.sectId === report.attackerSectId ? 'red' : 'blue'}>
                      {player.sectName}
                    </Tag>
                  </Space>
                }
                description={`击杀: ${player.kills} | 死亡: ${player.deaths} | 造成伤害: ${formatNumber(player.damageDealt)} | 承受伤害: ${formatNumber(player.damageTaken)}`}
              />
              <Space>
                <Tag color="red">击杀 {player.kills}</Tag>
                <Tag color="default">死亡 {player.deaths}</Tag>
                <Tag color={player.survived ? 'green' : 'gray'}>{player.survived ? '存活' : '阵亡'}</Tag>
              </Space>
            </List.Item>
          )}
        />
      </Card>
    </div>
  );
};

export default WarReport;
