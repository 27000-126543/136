import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Select, Progress, message } from 'antd';
import { SearchOutlined, EyeOutlined, CheckCircleOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { taskApi } from '@/services/api';
import { formatNumber, formatRelativeTime, getTaskTypeName, getTaskStatusName, getTaskStatusColor } from '@/utils/format';
import type { Task, PaginatedResponse } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { useAuthStore } from '@/store';
import { TaskStatus, TaskType } from '@shared/types';

const MyTasks: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<Task>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [filterStatus, setFilterStatus] = useState<string | undefined>();

  const fetchTasks = async (page = 1, pageSize = 10) => {
    if (!user?.sectId) return;
    setLoading(true);
    try {
      const result = await taskApi.getMyTasks({
        page,
        pageSize,
        status: filterStatus,
      });
      setData(result);
    } catch {
      message.error('获取任务列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.sectId) {
      fetchTasks();
    }
  }, [user?.sectId, filterStatus]);

  const handleComplete = async (taskId: string) => {
    try {
      await taskApi.complete(taskId);
      message.success('任务完成');
      fetchTasks(data.page, data.pageSize);
    } catch {
      message.error('任务提交失败');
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
      title: '进度',
      key: 'progress',
      render: (_, record) => (
        <div style={{ width: 150 }}>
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
      title: '奖励',
      key: 'rewards',
      render: (_, record) => (
        <div style={{ fontSize: 12 }}>
          经验: {formatNumber(record.rewards.exp)}
        </div>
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
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/tasks/${record.id}`)}
          >
            详情
          </Button>
          {record.status === TaskStatus.IN_PROGRESS && record.progress >= record.maxProgress && (
            <Button
              type="primary"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleComplete(record.id)}
            >
              提交
            </Button>
          )}
        </Space>
      ),
    },
  ];

  if (!user?.sectId) {
    return (
      <Card style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty title="您还没有加入任何门派" description="请先加入门派后查看任务" />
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
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>我的任务</h1>
          <p style={{ color: '#999', margin: 0 }}>查看我接受和发布的任务</p>
        </div>
        <Button type="primary" onClick={() => navigate('/tasks/publish')}>
          发布任务
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="任务状态"
            style={{ width: 150 }}
            allowClear
            value={filterStatus}
            onChange={setFilterStatus}
            suffixIcon={<SearchOutlined />}
          >
            {Object.values(TaskStatus).map((status) => (
              <Select.Option key={status} value={status}>
                {getTaskStatusName(status)}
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
          locale={{ emptyText: <Empty title="暂无任务" description="快去任务大厅接取任务吧" /> }}
        />
      </Card>
    </div>
  );
};

export default MyTasks;
