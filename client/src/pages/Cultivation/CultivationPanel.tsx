import React, { useState, useEffect } from 'react';
import { Card, Button, Space, Select, Row, Col, Statistic, Progress, List, Tag, message, Descriptions } from 'antd';
import { ArrowLeftOutlined, BookOutlined, ThunderboltOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { cultivationApi, discipleApi } from '@/services/api';
import { formatPower, formatNumber, getRarityColor, getRarityName, getSkillTypeName } from '@/utils/format';
import type { Disciple, Skill } from '@/types';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { useAuthStore } from '@/store';
import { SkillType, Rarity } from '@shared/types';

const CultivationPanel: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [disciples, setDisciples] = useState<Disciple[]>([]);
  const [selectedDisciple, setSelectedDisciple] = useState<string>('');
  const [skills, setSkills] = useState<Skill[]>([]);
  const [selectedSkill, setSelectedSkill] = useState<string>('');
  const [currentDisciple, setCurrentDisciple] = useState<Disciple | null>(null);

  useEffect(() => {
    if (user?.sectId) {
      fetchDisciples();
    }
  }, [user?.sectId]);

  useEffect(() => {
    if (selectedDisciple) {
      fetchSkills(selectedDisciple);
      fetchDiscipleDetail(selectedDisciple);
    }
  }, [selectedDisciple]);

  const fetchDisciples = async () => {
    if (!user?.sectId) return;
    setLoading(true);
    try {
      const data = await discipleApi.getMyDisciples({ pageSize: 100 });
      setDisciples(data.items);
      if (data.items.length > 0) {
        setSelectedDisciple(data.items[0].id);
      }
    } catch {
      message.error('获取弟子列表失败');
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

  const fetchDiscipleDetail = async (discipleId: string) => {
    try {
      const data = await discipleApi.getDisciple(discipleId);
      setCurrentDisciple(data);
    } catch {
      message.error('获取弟子信息失败');
    }
  };

  const handleCultivate = async () => {
    if (!selectedDisciple || !selectedSkill) {
      message.warning('请先选择弟子和功法');
      return;
    }
    try {
      const result = await cultivationApi.cultivate(selectedDisciple, selectedSkill);
      message.success(`修炼成功，获得 ${result.exp} 经验，等级提升到 ${result.level} 级`);
      fetchSkills(selectedDisciple);
      fetchDiscipleDetail(selectedDisciple);
    } catch {
      message.error('修炼失败');
    }
  };

  const handlePractice = async () => {
    if (!selectedDisciple) {
      message.warning('请先选择弟子');
      return;
    }
    try {
      const result = await cultivationApi.practice(selectedDisciple);
      message.success(`修炼成功，获得 ${result.exp} 经验，修为提升 ${result.cultivationBase}`);
      fetchDiscipleDetail(selectedDisciple);
    } catch {
      message.error('修炼失败');
    }
  };

  if (!user?.sectId) {
    return (
      <Card style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty title="您还没有加入任何门派" description="请先加入门派后进行修炼" />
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

  if (loading && disciples.length === 0) {
    return <Loading />;
  }

  return (
    <div>
      <div className="page-header">
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
          返回
        </Button>
        <h1>修炼面板</h1>
        <p style={{ color: '#999', margin: '8px 0 0 0' }}>
          选择弟子进行修炼，提升功法等级和修为
        </p>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card title="选择弟子">
            <Select
              placeholder="请选择弟子"
              style={{ width: '100%', marginBottom: 16 }}
              value={selectedDisciple}
              onChange={setSelectedDisciple}
            >
              {disciples.map((d) => (
                <Select.Option key={d.id} value={d.id}>
                  {d.name} (Lv.{d.level})
                </Select.Option>
              ))}
            </Select>

            {currentDisciple && (
              <div>
                <div style={{ textAlign: 'center', marginBottom: 16 }}>
                  <div
                    style={{
                      width: 80,
                      height: 80,
                      borderRadius: '50%',
                      backgroundColor: '#1890ff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 12px',
                    }}
                  >
                    <UserOutlined style={{ fontSize: 40, color: 'white' }} />
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 600 }}>
                    {currentDisciple.name}
                  </div>
                  <div style={{ color: '#666' }}>
                    等级 {currentDisciple.level}
                  </div>
                </div>

                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Card size="small">
                      <Statistic
                        title="战力"
                        value={formatPower(currentDisciple.power)}
                        valueStyle={{ fontSize: 16 }}
                      />
                    </Card>
                  </Col>
                  <Col span={12}>
                    <Card size="small">
                      <Statistic
                        title="修为"
                        value={formatNumber(currentDisciple.cultivationBase)}
                        valueStyle={{ fontSize: 16 }}
                      />
                    </Card>
                  </Col>
                </Row>

                <Card size="small" style={{ marginTop: 16 }}>
                  <div style={{ marginBottom: 8 }}>经验进度</div>
                  <Progress
                    percent={Math.round(
                      (currentDisciple.exp / currentDisciple.maxExp) * 100
                    )}
                  />
                  <div style={{ textAlign: 'right', fontSize: 12, color: '#666' }}>
                    {formatNumber(currentDisciple.exp)} / {formatNumber(currentDisciple.maxExp)}
                  </div>
                </Card>

                <Button
                  type="primary"
                  block
                  style={{ marginTop: 16 }}
                  onClick={handlePractice}
                  disabled={currentDisciple.status !== 'idle'}
                >
                  <ThunderboltOutlined /> 打坐修炼
                </Button>
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} md={16}>
          <Card
            title="已学功法"
            extra={
              <Button type="link" onClick={() => navigate('/cultivation/skills')}>
                学习更多
              </Button>
            }
          >
            {currentDisciple && (
              <Select
                placeholder="选择要修炼的功法"
                style={{ width: 300, marginBottom: 16 }}
                value={selectedSkill || undefined}
                onChange={setSelectedSkill}
              >
                {skills.map((skill) => (
                  <Select.Option key={skill.id} value={skill.id}>
                    {skill.name} (Lv.{skill.level})
                  </Select.Option>
                ))}
              </Select>
            )}

            {selectedSkill && (
              <Button
                type="primary"
                onClick={handleCultivate}
                style={{ marginLeft: 8, marginBottom: 16 }}
                disabled={!currentDisciple || currentDisciple.status !== 'idle'}
              >
                <BookOutlined /> 修炼功法
              </Button>
            )}

            {skills.length > 0 ? (
              <List
                grid={{ gutter: 16, xs: 1, sm: 2, md: 3 }}
                dataSource={skills}
                renderItem={(skill) => (
                  <List.Item key={skill.id}>
                    <Card
                      size="small"
                      hoverable
                      style={{
                        borderLeft: `4px solid ${getRarityColor(skill.rarity)}`,
                      }}
                      onClick={() => setSelectedSkill(skill.id)}
                    >
                      <div style={{ marginBottom: 8 }}>
                        <div
                          style={{
                            fontWeight: 500,
                            color: getRarityColor(skill.rarity),
                            marginBottom: 4,
                          }}
                        >
                          {skill.name}
                        </div>
                        <Space size={4}>
                          <Tag color="blue" style={{ margin: 0, fontSize: 11 }}>
                            {getSkillTypeName(skill.type as SkillType)}
                          </Tag>
                          <Tag
                            color={getRarityColor(skill.rarity)}
                            style={{ margin: 0, fontSize: 11 }}
                          >
                            {getRarityName(skill.rarity)}
                          </Tag>
                        </Space>
                      </div>
                      <p style={{ color: '#666', fontSize: 12, marginBottom: 8 }}>
                        {skill.effect}
                      </p>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 8,
                        }}
                      >
                        <span style={{ color: '#666', fontSize: 12 }}>
                          等级 {skill.level}/{skill.maxLevel}
                        </span>
                        <span
                          style={{ fontWeight: 500, color: '#1890ff', fontSize: 12 }}
                        >
                          威力: {formatPower(skill.power)}
                        </span>
                      </div>
                      <Progress
                        percent={Math.round(
                          (skill.exp / skill.maxExp) * 100
                        )}
                        size="small"
                      />
                    </Card>
                  </List.Item>
                )}
              />
            ) : (
              <Empty
                title="还没有学习任何功法"
                description="快去功法列表学习功法吧"
              />
            )}
          </Card>

          {currentDisciple && (
            <Card title="天赋资质" style={{ marginTop: 16 }}>
              <Descriptions column={2} bordered size="small">
                <Descriptions.Item label="根骨">
                  {currentDisciple.talent.rootBone}
                </Descriptions.Item>
                <Descriptions.Item label="悟性">
                  {currentDisciple.talent.comprehension}
                </Descriptions.Item>
                <Descriptions.Item label="体质">
                  {currentDisciple.talent.constitution}
                </Descriptions.Item>
                <Descriptions.Item label="福缘">
                  {currentDisciple.talent.luck}
                </Descriptions.Item>
              </Descriptions>
            </Card>
          )}
        </Col>
      </Row>
    </div>
  );
};

export default CultivationPanel;
