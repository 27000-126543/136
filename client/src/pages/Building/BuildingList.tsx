import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Select, Progress, message } from 'antd';
import { SearchOutlined, EyeOutlined, BuildOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { buildingApi } from '@/services/api';
import { formatNumber, formatDuration, getBuildingTypeName } from '@/utils/format';
import type { Building } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { useAuthStore } from '@/store';
import { BuildingType } from '@shared/types';

const BuildingList: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [filterType, setFilterType] = useState<string | undefined>();

  useEffect(() => {
    if (user?.sectId) {
      fetchBuildings();
    }
  }, [user?.sectId]);

  const fetchBuildings = async () => {
    if (!user?.sectId) return;
    setLoading(true);
    try {
      const data = await buildingApi.getMyBuildings();
      setBuildings(data);
    } catch {
      message.error('获取建筑列表失败');
    } finally {
      setLoading(false);
    }
  };

  const filteredBuildings = filterType
    ? buildings.filter((b) => b.type === filterType)
    : buildings;

  const columns: ColumnsType<Building> = [
    {
      title: '建筑名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record) => (
        <Space>
          <BuildOutlined style={{ color: '#1890ff' }} />
          <div>
            <div style={{ fontWeight: 500 }}>{text}</div>
            <div style={{ fontSize: 12, color: '#666' }}>
              {getBuildingTypeName(record.type as BuildingType)}
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: BuildingType) => (
        <Tag color="blue">{getBuildingTypeName(type)}</Tag>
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
      sorter: (a, b) => a.level - b.level,
    },
    {
      title: '贡献进度',
      key: 'contribution',
      render: (_, record) => (
        <div style={{ width: 200 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
            <span>{formatNumber(record.contribution)}</span>
            <span>{formatNumber(record.upgradeCost)}</span>
          </div>
          <Progress
            percent={Math.round((record.contribution / record.upgradeCost) * 100)}
            size="small"
          />
        </div>
      ),
    },
    {
      title: '升级时间',
      dataIndex: 'upgradeTime',
      key: 'upgradeTime',
      render: (time: number) => formatDuration(time),
    },
    {
      title: '状态',
      dataIndex: 'isUpgrading',
      key: 'isUpgrading',
      render: (isUpgrading: boolean) => (
        <Tag color={isUpgrading ? 'processing' : 'green'}>
          {isUpgrading ? '升级中' : '正常'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/buildings/${record.id}`)}
        >
          详情
        </Button>
      ),
    },
  ];

  if (!user?.sectId) {
    return (
      <Card style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty title="您还没有加入任何门派" description="请先加入门派后查看建筑列表" />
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
        <h1>建筑列表</h1>
        <p style={{ color: '#999', margin: 0 }}>查看和管理门派所有建筑</p>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="建筑类型"
            style={{ width: 150 }}
            allowClear
            value={filterType}
            onChange={setFilterType}
            suffixIcon={<SearchOutlined />}
          >
            {Object.values(BuildingType).map((type) => (
              <Select.Option key={type} value={type}>
                {getBuildingTypeName(type)}
              </Select.Option>
            ))}
          </Select>
        </Space>
      </Card>

      <Card>
        <Table
          loading={loading}
          columns={columns}
          dataSource={filteredBuildings}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
          locale={{ emptyText: <Empty title="暂无建筑" description="快去建设门派建筑吧" /> }}
        />
      </Card>
    </div>
  );
};

export default BuildingList;
