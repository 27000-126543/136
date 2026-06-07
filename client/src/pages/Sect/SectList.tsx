import React, { useState, useEffect } from 'react';
import { Table, Input, Select, Button, Space, Card, Tag, message } from 'antd';
import { SearchOutlined, PlusOutlined, EyeOutlined, TeamOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { sectApi } from '@/services/api';
import { formatPower, formatNumber, getSectStyleName, getSectPurposeName } from '@/utils/format';
import type { Sect, PaginatedResponse } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { SectStyle, SectPurpose } from '@shared/types';

const SectList: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<Sect>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [filters, setFilters] = useState({
    keyword: '',
    style: undefined as string | undefined,
    purpose: undefined as string | undefined,
  });

  const fetchSects = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await sectApi.listSects({
        page,
        pageSize,
        ...filters,
      });
      setData(result);
    } catch {
      message.error('获取门派列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSects();
  }, [filters]);

  const handleSearch = () => {
    fetchSects(1, data.pageSize);
  };

  const handleReset = () => {
    setFilters({ keyword: '', style: undefined, purpose: undefined });
  };

  const handleJoin = async (sectId: string) => {
    try {
      await sectApi.join(sectId);
      message.success('加入门派成功');
      navigate('/sect/my');
    } catch {
      message.error('加入门派失败');
    }
  };

  const columns: ColumnsType<Sect> = [
    {
      title: '门派名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record) => (
        <Space>
          <TeamOutlined style={{ color: '#1890ff' }} />
          <span style={{ fontWeight: 500 }}>{text}</span>
        </Space>
      ),
    },
    {
      title: '门派风格',
      dataIndex: 'style',
      key: 'style',
      render: (style: SectStyle) => <Tag color="blue">{getSectStyleName(style)}</Tag>,
    },
    {
      title: '门派宗旨',
      dataIndex: 'purpose',
      key: 'purpose',
      render: (purpose: SectPurpose) => <Tag color="green">{getSectPurposeName(purpose)}</Tag>,
    },
    {
      title: '掌门',
      dataIndex: 'leaderName',
      key: 'leaderName',
    },
    {
      title: '成员数',
      dataIndex: 'memberCount',
      key: 'memberCount',
      render: (count: number, record) => `${formatNumber(count)}/${record.maxMembers}`,
      sorter: (a, b) => a.memberCount - b.memberCount,
    },
    {
      title: '战力',
      dataIndex: 'power',
      key: 'power',
      render: (power: number) => formatPower(power),
      sorter: (a, b) => a.power - b.power,
    },
    {
      title: '等级',
      dataIndex: 'level',
      key: 'level',
      sorter: (a, b) => a.level - b.level,
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/sect/${record.id}`)}
          >
            详情
          </Button>
          <Button
            type="primary"
            size="small"
            onClick={() => handleJoin(record.id)}
          >
            加入
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>门派列表</h1>
          <p style={{ color: '#999', margin: 0 }}>浏览所有门派，选择适合您的门派加入</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/sect/create')}>
          创建门派
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            placeholder="搜索门派名称"
            prefix={<SearchOutlined />}
            style={{ width: 200 }}
            value={filters.keyword}
            onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
            onPressEnter={handleSearch}
          />
          <Select
            placeholder="门派风格"
            style={{ width: 150 }}
            allowClear
            value={filters.style}
            onChange={(value) => setFilters({ ...filters, style: value })}
          >
            {Object.values(SectStyle).map((style) => (
              <Select.Option key={style} value={style}>
                {getSectStyleName(style)}
              </Select.Option>
            ))}
          </Select>
          <Select
            placeholder="门派宗旨"
            style={{ width: 150 }}
            allowClear
            value={filters.purpose}
            onChange={(value) => setFilters({ ...filters, purpose: value })}
          >
            {Object.values(SectPurpose).map((purpose) => (
              <Select.Option key={purpose} value={purpose}>
                {getSectPurposeName(purpose)}
              </Select.Option>
            ))}
          </Select>
          <Button type="primary" onClick={handleSearch}>
            搜索
          </Button>
          <Button onClick={handleReset}>重置</Button>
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
            onChange: (page, pageSize) => fetchSects(page, pageSize),
          }}
          locale={{ emptyText: <Empty title="暂无门派" description="还没有任何门派，快来创建第一个吧！" /> }}
        />
      </Card>
    </div>
  );
};

export default SectList;
