import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Select, message } from 'antd';
import { SearchOutlined, EyeOutlined, StopOutlined, ShoppingOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { tradeApi } from '@/services/api';
import { formatSilver, formatRelativeTime, getRarityColor, getRarityName, getTradeTypeName, getTradeStatusName } from '@/utils/format';
import type { Trade, PaginatedResponse } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import ConfirmModal from '@/components/Common/ConfirmModal';

const MyTrades: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<Trade>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [filterStatus, setFilterStatus] = useState<string | undefined>();
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);

  const fetchTrades = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await tradeApi.getMyTrades({
        page,
        pageSize,
        status: filterStatus,
      });
      setData(result);
    } catch {
      message.error('获取交易列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrades();
  }, [filterStatus]);

  const handleCancel = async () => {
    if (!selectedTrade) return;
    try {
      await tradeApi.cancelItem(selectedTrade.id);
      message.success('已下架物品');
      setCancelModalVisible(false);
      setSelectedTrade(null);
      fetchTrades(data.page, data.pageSize);
    } catch {
      message.error('下架失败');
    }
  };

  const columns: ColumnsType<Trade> = [
    {
      title: '物品信息',
      key: 'item',
      render: (_, record) => (
        <Space>
          <ShoppingOutlined style={{ color: getRarityColor(record.itemRarity) }} />
          <div>
            <div style={{ fontWeight: 500, color: getRarityColor(record.itemRarity) }}>
              {record.itemName}
            </div>
            <Space size={4}>
              <Tag color={getRarityColor(record.itemRarity)} style={{ margin: 0, fontSize: 11 }}>
                {getRarityName(record.itemRarity)}
              </Tag>
              <Tag color="blue" style={{ margin: 0, fontSize: 11 }}>
                {getTradeTypeName(record.itemType)}
              </Tag>
            </Space>
          </div>
        </Space>
      ),
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
    },
    {
      title: '单价',
      dataIndex: 'price',
      key: 'price',
      render: (price: number) => formatSilver(price),
    },
    {
      title: '总价',
      key: 'totalPrice',
      render: (_, record) => (
        <span style={{ color: '#faad14', fontWeight: 500 }}>
          {formatSilver(record.price * record.quantity)}
        </span>
      ),
    },
    {
      title: '买家',
      dataIndex: 'buyerName',
      key: 'buyerName',
      render: (name: string | null) => name || '-',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'listed' ? 'processing' : status === 'sold' ? 'success' : 'default'}>
          {getTradeStatusName(status)}
        </Tag>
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
          {record.status === 'listed' && (
            <Button
              type="link"
              danger
              icon={<StopOutlined />}
              onClick={() => {
                setSelectedTrade(record);
                setCancelModalVisible(true);
              }}
            >
              下架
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
          <h1>我的交易</h1>
          <p style={{ color: '#999', margin: 0 }}>查看我上架和购买的物品</p>
        </div>
        <Button type="primary" onClick={() => navigate('/trades/list')}>
          上架物品
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="交易状态"
            style={{ width: 150 }}
            allowClear
            value={filterStatus}
            onChange={setFilterStatus}
            suffixIcon={<SearchOutlined />}
          >
            <Select.Option value="listed">上架中</Select.Option>
            <Select.Option value="sold">已售出</Select.Option>
            <Select.Option value="cancelled">已取消</Select.Option>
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
            onChange: (page, pageSize) => fetchTrades(page, pageSize),
          }}
          locale={{ emptyText: <Empty title="暂无交易记录" description="快去上架物品吧" /> }}
        />
      </Card>

      <ConfirmModal
        open={cancelModalVisible}
        title="确认下架"
        content={
          <p>
            确定要下架 <strong>{selectedTrade?.itemName}</strong> 吗？
          </p>
        }
        onOk={handleCancel}
        onCancel={() => {
          setCancelModalVisible(false);
          setSelectedTrade(null);
        }}
        okText="确认下架"
        danger
      />
    </div>
  );
};

export default MyTrades;
