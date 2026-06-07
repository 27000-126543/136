import React, { useState, useEffect } from 'react';
import { Card, Tabs, Table, Tag, Button, Space, Select, message } from 'antd';
import { TrophyOutlined, TeamOutlined, UserOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { leaderboardApi } from '@/services/api';
import { formatPower, formatNumber } from '@/utils/format';
import type { LeaderboardEntry, PaginatedResponse } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';

const Leaderboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'sect' | 'disciple' | 'power'>('sect');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<LeaderboardEntry>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
  });

  const fetchLeaderboard = async (type: 'sect' | 'disciple' | 'power', page = 1, pageSize = 20) => {
    setLoading(true);
    try {
      const result = await leaderboardApi.getLeaderboard(type, {
        page,
        pageSize,
      });
      setData(result);
    } catch {
      message.error('获取排行榜失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard(activeTab);
  }, [activeTab]);

  const getRankIcon = (rank: number) => {
    if (rank === 1) {
      return <span style={{ color: '#faad14', fontSize: 20 }}>🥇</span>;
    }
    if (rank === 2) {
      return <span style={{ color: '#bfbfbf', fontSize: 20 }}>🥈</span>;
    }
    if (rank === 3) {
      return <span style={{ color: '#d48806', fontSize: 20 }}>🥉</span>;
    }
    return <span style={{ color: '#999', fontWeight: 600 }}>{rank}</span>;
  };

  const columns: ColumnsType<LeaderboardEntry> = [
    {
      title: '排名',
      dataIndex: 'rank',
      key: 'rank',
      width: 80,
      align: 'center',
      render: (rank: number) => getRankIcon(rank),
    },
    {
      title: activeTab === 'sect' ? '门派名称' : '名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record) => (
        <Space>
          {activeTab === 'sect' ? (
            <TeamOutlined style={{ color: '#1890ff' }} />
          ) : (
            <UserOutlined style={{ color: '#1890ff' }} />
          )}
          <span style={{ fontWeight: 500 }}>{text}</span>
          {record.sectName && (
            <Tag color="blue" style={{ fontSize: 11 }}>
              {record.sectName}
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: '等级',
      dataIndex: 'level',
      key: 'level',
      width: 100,
    },
    {
      title: activeTab === 'power' ? '战力' : '总战力',
      dataIndex: 'power',
      key: 'power',
      render: (power: number) => (
        <span style={{ color: '#faad14', fontWeight: 500 }}>
          <ThunderboltOutlined /> {formatPower(power)}
        </span>
      ),
      sorter: (a, b) => a.power - b.power,
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) =>
        activeTab === 'sect' ? (
          <Button type="link" onClick={() => navigate(`/sect/${record.id}`)}>
            查看
          </Button>
        ) : activeTab === 'disciple' ? (
          <Button type="link" onClick={() => navigate(`/disciples/${record.id}`)}>
            查看
          </Button>
        ) : null,
    },
  ];

  const tabItems = [
    {
      key: 'sect',
      label: (
        <Space>
          <TeamOutlined />
          门派排行榜
        </Space>
      ),
    },
    {
      key: 'disciple',
      label: (
        <Space>
          <UserOutlined />
          弟子排行榜
        </Space>
      ),
    },
    {
      key: 'power',
      label: (
        <Space>
          <ThunderboltOutlined />
          战力排行榜
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <TrophyOutlined style={{ color: '#faad14', fontSize: 28 }} />
            排行榜
          </h1>
          <p style={{ color: '#999', margin: '8px 0 0 0' }}>查看江湖各大势力排名</p>
        </div>
      </div>

      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as 'sect' | 'disciple' | 'power')}
          items={tabItems}
          tabBarExtraContent={
            <Space>
              <Select
                defaultValue="all"
                style={{ width: 120 }}
                onChange={() => fetchLeaderboard(activeTab)}
              >
                <Select.Option value="all">全部</Select.Option>
                <Select.Option value="week">本周</Select.Option>
                <Select.Option value="month">本月</Select.Option>
              </Select>
            </Space>
          }
        >
          <Table
            loading={loading}
            columns={columns}
            dataSource={data.items}
            rowKey="id"
            pagination={{
              current: data.page,
              pageSize: data.pageSize,
              total: data.total,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 条`,
              onChange: (page, pageSize) => fetchLeaderboard(activeTab, page, pageSize),
            }}
            locale={{ emptyText: <Empty title="暂无数据" description="排行榜还没有数据" /> }}
            rowClassName={(record) =>
              record.rank <= 3 ? 'table-row-highlight' : ''
            }
          />
        </Tabs>
      </Card>

      <style>{`
        .table-row-highlight {
          background: linear-gradient(90deg, #fffbe6 0%, transparent 100%);
        }
        .table-row-highlight:hover > td {
          background: #fff7e6 !important;
        }
      `}</style>
    </div>
  );
};

export default Leaderboard;
