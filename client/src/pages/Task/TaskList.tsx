import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Select, Progress, Input, message } from 'antd';
import { SearchOutlined, EyeOutlined, PlusOutlined, ThunderboltOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { taskApi } from '@/services/api';
import { formatNumber, formatDuration, formatRelativeTime, getTaskTypeName, getTaskStatusName, getTaskStatusColor } from '@/utils/format';
import type { Task, PaginatedResponse } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { TaskType, TaskStatus } from '@shared/types';

const TaskList: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<Task>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [filters, setFilters] = useState({
    keyword: '',
    type: undefined as string | undefined,
    status: undefined as string | undefined,
    difficulty: undefined as number | undefined,
  });

  const fetchTasks = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await taskApi.getTasks({
        page,
        pageSize,
        ...filters,
      });
      setData(result);
    } catch {
      message.error('获取任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [filters]);

  const handleAccept = async (taskId: string) => {
    try {
      await taskApi.accept(taskId, '');
      message.success('接受任务成功');
      fetchTasks(data.page, data.pageSize);
    } catch {
      message.error('接受任务失败');
    }
  };

  const columns: ColumnsType<Task> = [
    {
      title: '任务标题',
      dataIndex: 'title',
      key: 'title',
      render: (text: string, record) => (
        <Space>
          <ThunderboltOutlined style={{ color: '#1890ff' }} />
          <div>
            <div style={{ fontWeight: 500 }}>{text}</div>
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
      render: (type: TaskType) => (
        <Tag color="blue">{getTaskTypeName(type)}</Tag>
      ),
    },
    {
      title: '难度',
      dataIndex: 'difficulty',
      key: 'difficulty',
      render: (difficulty: number) => (
        <div>
          {[...Array(5)].map((_, i) => (
            <span
              key={i}
              style={{ color: i < difficulty ? '#faad14' : '#d9d9d9' }}
            >
              ★
            </span>
          ))}
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: TaskStatus) => (
        <Tag color={getTaskStatusColor(status)}>
          {getTaskStatusName(status)}
        </Tag>
      ),
    },
    {
      title: '奖励',
      key: 'rewards',
      render: (_, record) => (
        <div style={{ fontSize: 12 }}>
          <div>经验: {formatNumber(record.rewards.exp)}</div>
          <div>贡献: {formatNumber(record.rewards.contribution)}</div>
          <div>银两: {formatNumber(record.rewards.silver)}</div>
        </div>
      ),
    },
    {
      title: '进度',
      key: 'progress',
      render: (_, record) => (
        <div style={{ width: 120 }}>
          <Progress
            percent={Math.round((record.progress / record.maxProgress) * 100)}
            size="small"
          />
          <div style={{ fontSize: 11, textAlign: 'right', color: '#999' }}>
            {record.progress}/{record.maxProgress}
          </div>
        </div>
      ),
    },
    {
      title: '发布者',
      dataIndex: 'publisherName',
      key: 'publisherName',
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
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/tasks/${record.id}`)}
          >
            详情
          </Button>
          {record.status === TaskStatus.PUBLISHED && (
            <Button
              type="primary"
              size="small"
              onClick={() => handleAccept(record.id)}
            >
              接受
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>任务大厅</h1>
          <p style={{ color: '#999', margin: 0 }}>浏览和接受各种门派任务</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/tasks/publish')}>
          发布任务
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            placeholder="搜索任务标题"
            prefix={<SearchOutlined />}
            style={{ width: 200 }}
            value={filters.keyword}
            onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
          />
          <Select
            placeholder="任务类型"
            style={{ width: 150 }}
            allowClear
            value={filters.type}
            onChange={(value) => setFilters({ ...filters, type: value })}
          >
            {Object.values(TaskType).map((type) => (
              <Select.Option key={type} value={type}>
                {getTaskTypeName(type)}
              </Select.Option>
            ))}
          </Select>
          <Select
            placeholder="任务状态"
            style={{ width: 150 }}
            allowClear
            value={filters.status}
            onChange={(value) => setFilters({ ...filters, status: value })}
          >
            {Object.values(TaskStatus).map((status) => (
              <Select.Option key={status} value={status}>
                {getTaskStatusName(status)}
              </Select.Option>
            ))}
          </Select>
          <Select
            placeholder="难度等级"
            style={{ width: 150 }}
            allowClear
            value={filters.difficulty}
            onChange={(value) => setFilters({ ...filters, difficulty: value })}
          >
            {[1, 2, 3, 4, 5].map((level) => (
              <Select.Option key={level} value={level}>
                {level} 星
              </Select.Option>
            ))}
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
            onChange: (page, pageSize) => fetchTasks(page, pageSize),
          }}
          locale={{ emptyText: <Empty title="暂无任务" description="快来发布第一个任务吧" /> }}
        />
      </Card>
    </div>
  );
};

export default TaskList;
