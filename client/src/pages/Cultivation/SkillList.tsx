import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Select, Progress, message, List, Avatar } from 'antd';
import { SearchOutlined, BookOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { cultivationApi } from '@/services/api';
import { formatPower, formatNumber, getRarityColor, getRarityName, getSkillTypeName, getRarityBgColor } from '@/utils/format';
import type { Skill } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { Rarity, SkillType } from '@shared/types';

const SkillList: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [filterRarity, setFilterRarity] = useState<string | undefined>();
  const [filterType, setFilterType] = useState<string | undefined>();

  useEffect(() => {
    fetchSkills();
  }, []);

  const fetchSkills = async () => {
    setLoading(true);
    try {
      const data = await cultivationApi.getAllSkills();
      setSkills(data);
    } catch {
      message.error('获取功法列表失败');
    } finally {
      setLoading(false);
    }
  };

  const filteredSkills = skills.filter((skill) => {
    if (filterRarity && skill.rarity !== filterRarity) return false;
    if (filterType && skill.type !== filterType) return false;
    return true;
  });

  const columns: ColumnsType<Skill> = [
    {
      title: '功法名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record) => (
        <Space>
          <Avatar
          style={{
            backgroundColor: getRarityBgColor(record.rarity),
            color: getRarityColor(record.rarity),
            fontWeight: 'bold',
          }}
          icon={<BookOutlined />}
        />
          <div>
            <div style={{ fontWeight: 500, color: getRarityColor(record.rarity) }}>
              {text}
            </div>
            <div style={{ fontSize: 12, color: '#666' }}>
              {record.description}
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: SkillType) => (
        <Tag color="blue">{getSkillTypeName(type)}</Tag>
      ),
    },
    {
      title: '稀有度',
      dataIndex: 'rarity',
      key: 'rarity',
      render: (rarity: Rarity) => (
        <Tag color={getRarityColor(rarity)}>{getRarityName(rarity)}</Tag>
      ),
    },
    {
      title: '等级',
      dataIndex: 'level',
      key: 'level',
      render: (level: number, record) => (
        <span>
          {level} / {record.maxLevel}
        </span>
      ),
    },
    {
      title: '威力',
      dataIndex: 'power',
      key: 'power',
      render: (power: number) => formatPower(power),
      sorter: (a, b) => a.power - b.power,
    },
    {
      title: '经验',
      key: 'exp',
      render: (_, record) => (
        <div style={{ width: 150 }}>
          <Progress
            percent={Math.round((record.exp / record.maxExp) * 100)}
            size="small"
          />
        </div>
      ),
    },
    {
      title: '所需修为',
      dataIndex: 'requiredCultivation',
      key: 'requiredCultivation',
      render: (value: number) => formatNumber(value),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          onClick={() => navigate('/cultivation/panel')}
        >
          学习
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>功法列表</h1>
        <p style={{ color: '#999', margin: 0 }}>浏览所有可学习的功法秘籍</p>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="功法类型"
            style={{ width: 150 }}
            allowClear
            value={filterType}
            onChange={setFilterType}
          >
            {Object.values(SkillType).map((type) => (
              <Select.Option key={type} value={type}>
                {getSkillTypeName(type)}
              </Select.Option>
            ))}
          </Select>
          <Select
            placeholder="稀有度"
            style={{ width: 150 }}
            allowClear
            value={filterRarity}
            onChange={setFilterRarity}
            suffixIcon={<SearchOutlined />}
          >
            {Object.values(Rarity).map((rarity) => (
              <Select.Option key={rarity} value={rarity}>
                {getRarityName(rarity)}
              </Select.Option>
            ))}
          </Select>
        </Space>
      </Card>

      <Card title="功法秘籍">
        {filteredSkills.length > 0 ? (
          <List
            grid={{ gutter: 16, xs: 1, sm: 2, md: 3, lg: 4 }}
            dataSource={filteredSkills}
            renderItem={(skill) => (
              <List.Item key={skill.id}>
                <Card
                  hoverable
                  style={{
                    borderLeft: `4px solid ${getRarityColor(skill.rarity)}`,
                    backgroundColor: getRarityBgColor(skill.rarity),
                  }}
                  onClick={() => navigate('/cultivation/panel')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <Avatar
                      style={{
                        backgroundColor: getRarityBgColor(skill.rarity),
                        color: getRarityColor(skill.rarity),
                      }}
                      icon={<BookOutlined />}
                    />
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          color: getRarityColor(skill.rarity),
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
                  </div>
                  <p style={{ color: '#666', fontSize: 12, marginBottom: 12 }}>
                    {skill.description}
                  </p>
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                    {skill.effect}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ color: '#666' }}>等级 {skill.level}/{skill.maxLevel}</span>
                    <span style={{ fontWeight: 500, color: '#1890ff' }}>
                      <ThunderboltOutlined /> {formatPower(skill.power)}
                    </span>
                  </div>
                  <Progress
                    percent={Math.round((skill.exp / skill.maxExp) * 100)}
                    size="small"
                  />
                  <div style={{ marginTop: 8, fontSize: 11, color: '#999', textAlign: 'right' }}>
                    需要修为: {formatNumber(skill.requiredCultivation)}
                  </div>
                </Card>
              </List.Item>
            )}
          />
        ) : (
          <Empty title="暂无功法" description="快去探索更多功法秘籍吧" />
        )}
      </Card>
    </div>
  );
};

export default SkillList;
