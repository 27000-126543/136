import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Select, message } from 'antd';
import { SearchOutlined, EyeOutlined, UserOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { tradeApi } from '@/services/api';
import { formatSilver, formatRelativeTime, formatDateTime } from '@/utils/format';
import type { Bounty, PaginatedResponse } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';

const BountyList: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<Bounty>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [filterStatus, setFilterStatus] = useState<string | undefined>();

  const fetchBounties = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await tradeApi.getBounties({
        page,
        pageSize,
        status: filterStatus,
      });
      setData(result);
    } catch {
      message.error('获取悬赏列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBounties();
  }, [filterStatus]);

  const columns: ColumnsType<Bounty> = [
    {
      title: '目标信息',
      key: 'target',
      render: (_, record) => (
        <Space>
          <UserOutlined style={{ color: '#ff4d4f' }} />
          <div>
            <div style={{ fontWeight: 500, color: '#ff4d4f' }}>
              {record.targetName}
            </div>
            <div style={{ fontSize: 12, color: '#666' }}>
              来自: {record.targetSectName}
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: '悬赏金额',
      dataIndex: 'reward',
      key: 'reward',
      render: (reward: number) => (
        <span style={{ color: '#faad14', fontWeight: 500 }}>
          {formatSilver(reward)}
        </span>
      ),
      sorter: (a, b) => a.reward - b.reward,
    },
    {
      title: '发布者',
      dataIndex: 'publisherName',
      key: 'publisherName',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'red' : status === 'completed' ? 'success' : 'default'}>
          {status === 'active' ? '进行中' : status === 'completed' ? '已完成' : '已过期'}
        </Tag>
      ),
    },
    {
      title: '截止时间',
      dataIndex: 'deadline',
      key: 'deadline',
      render: (date: Date) => (
        <Space>
          <ClockCircleOutlined />
          <span>{formatDateTime(date)}</span>
        </Space>
      ),
    },
    {
      title: '发布时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: Date) => formatRelativeTime(date),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => message.info('悬赏详情功能开发中')}
        >
          详情
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>悬赏列表</h1>
        <p style={{ color: '#999', margin: 0 }}>查看和接受各种悬赏任务</p>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="悬赏状态"
            style={{ width: 150 }}
            allowClear
            value={filterStatus}
            onChange={setFilterStatus}
            suffixIcon={<SearchOutlined />}
          >
            <Select.Option value="active">进行中</Select.Option>
            <Select.Option value="completed">已完成</Select.Option>
            <Select.Option value="expired">已过期</Select.Option>
          </Select>
        </Space>
      </Card>

      <Card>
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
            onChange: (page, pageSize) => fetchBounties(page, pageSize),
          }}
          locale={{ emptyText: <Empty title="暂无悬赏" description="还没有任何悬赏任务" /> }}
        />
      </Card>
    </div>
  );
};

export default BountyList;
