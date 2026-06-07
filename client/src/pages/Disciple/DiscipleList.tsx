import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Input, Select, Progress, message } from 'antd';
import { SearchOutlined, EyeOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { discipleApi } from '@/services/api';
import { formatPower, formatNumber, getDiscipleStatusName, getDiscipleStatusColor } from '@/utils/format';
import type { Disciple, PaginatedResponse } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { useAuthStore } from '@/store';

const DiscipleList: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<Disciple>>({
    rows: [],
    count: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [filters, setFilters] = useState({
    keyword: '',
    status: undefined as string | undefined,
  });

  const fetchDisciples = async (page = 1, pageSize = 10) => {
    if (!user?.sectId) return;
    setLoading(true);
    try {
      const result = await discipleApi.getDisciples(user.sectId, {
        page,
        pageSize,
      });
      setData(result);
    } catch {
      message.error('获取弟子列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.sectId) {
      fetchDisciples();
    }
  }, [user?.sectId]);

  const filteredData = (data.rows || []).filter((disciple) => {
    if (filters.keyword && !disciple.name.includes(filters.keyword)) {
      return false;
    }
    if (filters.status && disciple.status !== filters.status) {
      return false;
    }
    return true;
  });

  const columns: ColumnsType<Disciple> = [
    {
      title: '弟子名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string) => (
        <Space>
          <UserOutlined style={{ color: '#1890ff' }} />
          <span style={{ fontWeight: 500 }}>{text}</span>
        </Space>
      ),
    },
    {
      title: '等级',
      dataIndex: 'level',
      key: 'level',
      sorter: (a, b) => a.level - b.level,
    },
    {
      title: '战力',
      dataIndex: 'power',
      key: 'power',
      render: (power: number) => formatPower(power),
      sorter: (a, b) => a.power - b.power,
    },
    {
      title: '修为',
      dataIndex: 'cultivationBase',
      key: 'cultivationBase',
      render: (value: number) => formatNumber(value),
      sorter: (a, b) => a.cultivationBase - b.cultivationBase,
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
          style={{ width: 150 }}
        />
      ),
    },
    {
      title: '根骨',
      dataIndex: ['talent', 'rootBone'],
      key: 'rootBone',
      render: (value: number) => value,
    },
    {
      title: '悟性',
      dataIndex: ['talent', 'comprehension'],
      key: 'comprehension',
      render: (value: number) => value,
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
        <Empty title="您还没有加入任何门派" description="请先加入门派后查看弟子列表" />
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

  return (
    <div>
      <div className="page-header">
        <h1>弟子列表</h1>
        <p style={{ color: '#999', margin: 0 }}>查看和管理门派所有弟子</p>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            placeholder="搜索弟子名称"
            prefix={<SearchOutlined />}
            style={{ width: 200 }}
            value={filters.keyword}
            onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
          />
          <Select
            placeholder="弟子状态"
            style={{ width: 150 }}
            allowClear
            value={filters.status}
            onChange={(value) => setFilters({ ...filters, status: value })}
          >
            <Select.Option value="idle">空闲</Select.Option>
            <Select.Option value="cultivating">修炼中</Select.Option>
            <Select.Option value="task">执行任务</Select.Option>
            <Select.Option value="war">参战中</Select.Option>
          </Select>
        </Space>
      </Card>

      <Card>
        <Table
          loading={loading}
          columns={columns}
          dataSource={filteredData}
          rowKey="id"
          pagination={{
            current: data.page,
            pageSize: data.pageSize,
            total: data.count,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, pageSize) => fetchDisciples(page, pageSize),
          }}
          locale={{ emptyText: <Empty title="暂无弟子" description="快去招募弟子吧" /> }}
        />
      </Card>
    </div>
  );
};

export default DiscipleList;
