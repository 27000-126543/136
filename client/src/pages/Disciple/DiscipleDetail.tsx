import React, { useState, useEffect } from 'react';
import { Card, Descriptions, Tag, Button, Space, Row, Col, Statistic, Progress, List, message } from 'antd';
import { ArrowLeftOutlined, UserOutlined, TrophyOutlined, ThunderboltOutlined, BookOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { discipleApi, cultivationApi } from '@/services/api';
import { formatPower, formatNumber, formatDateTime, getDiscipleStatusName, getDiscipleStatusColor, getRarityColor, getRarityName, getSkillTypeName } from '@/utils/format';
import type { Disciple, Skill } from '@/types';
import Loading from '@/components/Common/Loading';
import { SkillType } from '@shared/types';

const DiscipleDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [disciple, setDisciple] = useState<Disciple | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);

  useEffect(() => {
    if (id) {
      fetchDiscipleDetail(id);
      fetchSkills(id);
    }
  }, [id]);

  const fetchDiscipleDetail = async (discipleId: string) => {
    setLoading(true);
    try {
      const data = await discipleApi.getDisciple(discipleId);
      setDisciple(data);
    } catch {
      message.error('获取弟子详情失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchSkills = async (discipleId: string) => {
    try {
      const data = await cultivationApi.getSkills(discipleId);
      setSkills(data);
    } catch {
      message.error('获取功法列表失败');
    }
  };

  const handlePractice = async () => {
    if (!id) return;
    try {
      const result = await cultivationApi.practice(id);
      message.success(`修炼成功，获得 ${result.exp} 经验，修为提升 ${result.cultivationBase}`);
      fetchDiscipleDetail(id);
    } catch {
      message.error('修炼失败');
    }
  };

  if (loading) {
    return <Loading />;
  }

  if (!disciple) {
    return <div>弟子不存在</div>;
  }

  const stats = [
    {
      title: '等级',
      value: disciple.level,
      icon: <UserOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
    },
    {
      title: '战力',
      value: formatPower(disciple.power),
      icon: <TrophyOutlined style={{ fontSize: 24, color: '#722ed1' }} />,
    },
    {
      title: '修为',
      value: formatNumber(disciple.cultivationBase),
      icon: <ThunderboltOutlined style={{ fontSize: 24, color: '#faad14' }} />,
    },
    {
      title: '功法数',
      value: skills.length,
      icon: <BookOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
    },
  ];

  return (
    <div>
      <div className="page-header">
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
          返回
        </Button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <h1 style={{ margin: 0 }}>{disciple.name}</h1>
          <Tag color={getDiscipleStatusColor(disciple.status)} style={{ fontSize: 14, padding: '4px 12px' }}>
            {getDiscipleStatusName(disciple.status)}
          </Tag>
        </div>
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

      <Card title="经验进度" style={{ marginBottom: 24 }}>
        <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
          <span>等级 {disciple.level} → {disciple.level + 1}</span>
          <span>{formatNumber(disciple.exp)} / {formatNumber(disciple.maxExp)}</span>
        </div>
        <Progress
          percent={Math.round((disciple.exp / disciple.maxExp) * 100)}
          strokeColor={{ from: '#108ee9', to: '#87d068' }}
        />
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card title="基本信息" style={{ marginBottom: 24 }}>
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="修为">{formatNumber(disciple.cultivationBase)}</Descriptions.Item>
              <Descriptions.Item label="创建时间">{formatDateTime(disciple.createdAt)}</Descriptions.Item>
              <Descriptions.Item label="更新时间">{formatDateTime(disciple.updatedAt)}</Descriptions.Item>
            </Descriptions>
          </Card>

          <Card title="天赋资质">
            <Row gutter={[8, 8]}>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>根骨</div>
                    <div style={{ fontSize: 20, fontWeight: 600, color: '#1890ff' }}>{disciple.talent.rootBone}</div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>悟性</div>
                    <div style={{ fontSize: 20, fontWeight: 600, color: '#722ed1' }}>{disciple.talent.comprehension}</div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>体质</div>
                    <div style={{ fontSize: 20, fontWeight: 600, color: '#52c41a' }}>{disciple.talent.constitution}</div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>福缘</div>
                    <div style={{ fontSize: 20, fontWeight: 600, color: '#faad14' }}>{disciple.talent.luck}</div>
                  </div>
                </Card>
              </Col>
            </Row>
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card title="战斗属性">
            <Row gutter={[8, 8]}>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>攻击</div>
                    <div style={{ fontSize: 18, fontWeight: 600 }}>{disciple.stats.attack}</div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>防御</div>
                    <div style={{ fontSize: 18, fontWeight: 600 }}>{disciple.stats.defense}</div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>气血</div>
                    <div style={{ fontSize: 18, fontWeight: 600 }}>{disciple.stats.hp}/{disciple.stats.maxHp}</div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>速度</div>
                    <div style={{ fontSize: 18, fontWeight: 600 }}>{disciple.stats.speed}</div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small">
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#666', fontSize: 12, marginBottom: 4 }}>暴击</div>
                    <div style={{ fontSize: 18, fontWeight: 600 }}>{disciple.stats.critical}%</div>
                  </div>
                </Card>
              </Col>
            </Row>
          </Card>

          <Card
            title="修炼操作"
            style={{ marginTop: 16 }}
            extra={
              <Button type="primary" onClick={handlePractice} disabled={disciple.status !== 'idle'}>
                开始修炼
              </Button>
            }
          >
            <p style={{ color: '#666', margin: 0 }}>
              {disciple.status === 'idle'
                ? '点击开始修炼可以获得经验和修为提升'
                : '弟子当前状态忙碌，无法进行修炼'}
            </p>
          </Card>
        </Col>
      </Row>

      <Card
        title="已学功法"
        style={{ marginTop: 24 }}
        extra={
          <Button type="link" onClick={() => navigate('/cultivation/skills')}>
            学习更多功法
          </Button>
        }
      >
        {skills.length > 0 ? (
          <List
            grid={{ gutter: 16, xs: 1, sm: 2, md: 3, lg: 4 }}
            dataSource={skills}
            renderItem={(skill) => (
              <List.Item>
                <Card
                  size="small"
                  hoverable
                  onClick={() => navigate(`/cultivation/skills`)}
                  style={{ borderLeft: `4px solid ${getRarityColor(skill.rarity)}` }}
                >
                  <div style={{ fontWeight: 500, marginBottom: 8 }}>{skill.name}</div>
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Tag color={getRarityColor(skill.rarity)} style={{ margin: 0 }}>
                        {getRarityName(skill.rarity)}
                      </Tag>
                      <Tag color="blue" style={{ margin: 0 }}>
                        {getSkillTypeName(skill.type as SkillType)}
                      </Tag>
                    </div>
                    <div style={{ fontSize: 12, color: '#666' }}>
                      等级 {skill.level}/{skill.maxLevel}
                    </div>
                    <Progress
                      percent={Math.round((skill.exp / skill.maxExp) * 100)}
                      size="small"
                    />
                    <div style={{ fontSize: 12, color: '#666', textAlign: 'right' }}>
                      威力: {formatPower(skill.power)}
                    </div>
                  </Space>
                </Card>
              </List.Item>
            )}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
            还没有学习任何功法
          </div>
        )}
      </Card>
    </div>
  );
};

export default DiscipleDetail;
