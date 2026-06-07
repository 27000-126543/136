import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Select, Progress, message, InputNumber, Modal } from 'antd';
import { SearchOutlined, EyeOutlined, RocketOutlined, PlusOutlined, TrophyOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { warApi, sectApi } from '@/services/api';
import { formatPower, formatNumber, formatDuration, formatRelativeTime, getWarStatusName, getWarStatusColor } from '@/utils/format';
import type { War, PaginatedResponse, Sect } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { useAuthStore } from '@/store';
import { WarStatus } from '@shared/types';

const WarList: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<War>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [filterStatus, setFilterStatus] = useState<string | undefined>();
  const [declareModalVisible, setDeclareModalVisible] = useState(false);
  const [targetSectId, setTargetSectId] = useState('');
  const [warDuration, setWarDuration] = useState<number | null>(3600);
  const [sects, setSects] = useState<Sect[]>([]);

  const fetchWars = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await warApi.getWars({
        page,
        pageSize,
        status: filterStatus,
      });
      setData(result);
    } catch {
      message.error('获取门派战列表失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchSects = async () => {
    try {
      const result = await sectApi.listSects({ pageSize: 100 });
      setSects(result.items);
    } catch {
      message.error('获取门派列表失败');
    }
  };

  useEffect(() => {
    fetchWars();
  }, [filterStatus]);

  const handleDeclare = async () => {
    if (!targetSectId || warDuration === null) {
      message.warning('请选择目标门派和战斗时长');
      return;
    }
    try {
      await warApi.declare(targetSectId, warDuration);
      message.success('宣战成功');
      setDeclareModalVisible(false);
      fetchWars();
    } catch {
      message.error('宣战失败');
    }
  };

  const handleAccept = async (warId: string) => {
    try {
      await warApi.accept(warId);
      message.success('接受战斗');
      fetchWars();
    } catch {
      message.error('接受战斗失败');
    }
  };

  const columns: ColumnsType<War> = [
    {
      title: '战斗信息',
      key: 'info',
      render: (_, record) => (
        <Space>
          <RocketOutlined style={{ color: '#ff4d4f' }} />
          <div>
            <div style={{ fontWeight: 500 }}>
              {record.attackerName} VS {record.defenderName}
            </div>
            <div style={{ fontSize: 12, color: '#666' }}>
              发起者: {record.attackerName}
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: WarStatus) => (
        <Tag color={getWarStatusColor(status)}>
          {getWarStatusName(status)}
        </Tag>
      ),
    },
    {
      title: '进攻方分数',
      dataIndex: 'attackerScore',
      key: 'attackerScore',
      render: (score: number, record) => (
        <div>
          <div style={{ fontWeight: 500, color: '#1890ff' }}>
            {formatNumber(score)}
          </div>
          <div style={{ fontSize: 11, color: '#666' }}>
            {record.attackerName}
          </div>
        </div>
      ),
    },
    {
      title: '防守方分数',
      dataIndex: 'defenderScore',
      key: 'defenderScore',
      render: (score: number, record) => (
        <div>
          <div style={{ fontWeight: 500, color: '#ff4d4f' }}>
            {formatNumber(score)}
          </div>
          <div style={{ fontSize: 11, color: '#666' }}>
            {record.defenderName}
          </div>
        </div>
      ),
    },
    {
      title: '战斗进度',
      key: 'progress',
      render: (_, record) => {
        if (record.status === WarStatus.PREPARING) {
          return <Tag color="orange">准备中</Tag>;
        }
        if (record.status === WarStatus.FINISHED) {
          return <Tag color="green">已结束</Tag>;
        }
        const total = record.attackerScore + record.defenderScore;
        const attackerPercent = total > 0 ? (record.attackerScore / total) * 100 : 50;
        return (
          <div style={{ width: 150 }}>
            <Progress
              percent={attackerPercent}
              success={{ percent: 100 - attackerPercent }}
              size="small"
              strokeColor="#1890ff"
            />
          </div>
        );
      },
    },
    {
      title: '持续时间',
      dataIndex: 'duration',
      key: 'duration',
      render: (duration: number) => formatDuration(duration),
    },
    {
      title: '开始时间',
      dataIndex: 'startTime',
      key: 'startTime',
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
            onClick={() => navigate(`/wars/${record.id}`)}
          >
            详情
          </Button>
          {record.status === WarStatus.FINISHED && (
            <Button
              type="link"
              icon={<TrophyOutlined />}
              onClick={() => navigate(`/wars/${record.id}/report`)}
            >
              战报
            </Button>
          )}
          {record.status === WarStatus.PREPARING &&
            record.defenderSectId === user?.sectId && (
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

  if (!user?.sectId) {
    return (
      <Card style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty title="您还没有加入任何门派" description="请先加入门派后参与门派战" />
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
          <h1>门派战列表</h1>
          <p style={{ color: '#999', margin: 0 }}>查看和参与门派之间的战斗</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            fetchSects();
            setDeclareModalVisible(true);
          }}
        >
          发起宣战
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="战斗状态"
            style={{ width: 150 }}
            allowClear
            value={filterStatus}
            onChange={setFilterStatus}
            suffixIcon={<SearchOutlined />}
          >
            {Object.values(WarStatus).map((status) => (
              <Select.Option key={status} value={status}>
                {getWarStatusName(status)}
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
            onChange: (page, pageSize) => fetchWars(page, pageSize),
          }}
          locale={{ emptyText: <Empty title="暂无门派战" description="快来发起第一场门派战吧" /> }}
        />
      </Card>

      <Modal
        title="发起宣战"
        open={declareModalVisible}
        onOk={handleDeclare}
        onCancel={() => setDeclareModalVisible(false)}
        okText="确认宣战"
        width={500}
      >
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8 }}>选择目标门派：</div>
          <Select
            placeholder="请选择要宣战的门派"
            style={{ width: '100%' }}
            value={targetSectId || undefined}
            onChange={setTargetSectId}
            filterOption={(input, option) =>
              (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
            }
            options={sects
              .filter((s) => s.id !== user?.sectId)
              .map((s) => ({
                value: s.id,
                label: `${s.name} (战力: ${formatPower(s.power)})`,
              }))}
          />
        </div>
        <div>
          <div style={{ marginBottom: 8 }}>战斗时长（秒）：</div>
          <InputNumber
            min={600}
            max={86400}
            value={warDuration}
            onChange={setWarDuration}
            style={{ width: '100%' }}
          />
          <p style={{ marginTop: 8, color: '#666', fontSize: 12 }}>
            战斗时长范围: 10分钟 - 24小时
          </p>
        </div>
      </Modal>
    </div>
  );
};

export default WarList;
