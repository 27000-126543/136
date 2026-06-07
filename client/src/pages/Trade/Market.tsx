import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, Select, Input, InputNumber, message, List, Descriptions } from 'antd';
import { SearchOutlined, EyeOutlined, ShoppingOutlined, ShoppingCartOutlined, DollarOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { tradeApi } from '@/services/api';
import { formatSilver, formatRelativeTime, getRarityColor, getRarityName, getTradeTypeName, getTradeStatusName, getRarityBgColor } from '@/utils/format';
import type { Trade, PaginatedResponse, PriceSuggestion } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import ConfirmModal from '@/components/Common/ConfirmModal';
import { Rarity, TradeType } from '@shared/types';

const Market: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<Trade>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [filters, setFilters] = useState({
    keyword: '',
    itemType: undefined as string | undefined,
    rarity: undefined as string | undefined,
    minPrice: undefined as number | undefined,
    maxPrice: undefined as number | undefined,
  });
  const [buyModalVisible, setBuyModalVisible] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [priceSuggestion, setPriceSuggestion] = useState<PriceSuggestion | null>(null);

  const fetchMarket = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await tradeApi.getMarket({
        page,
        pageSize,
        ...filters,
      });
      setData(result);
    } catch {
      message.error('获取市场列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMarket();
  }, [filters]);

  const fetchPriceSuggestion = async (itemType: string, itemName: string) => {
    try {
      const data = await tradeApi.getPriceSuggestion(itemType, itemName);
      setPriceSuggestion(data);
    } catch {
      setPriceSuggestion(null);
    }
  };

  const handleBuy = async () => {
    if (!selectedTrade) return;
    try {
      await tradeApi.buyItem(selectedTrade.id);
      message.success('购买成功');
      setBuyModalVisible(false);
      setSelectedTrade(null);
      fetchMarket(data.page, data.pageSize);
    } catch {
      message.error('购买失败');
    }
  };

  const openBuyModal = async (trade: Trade) => {
    setSelectedTrade(trade);
    setBuyModalVisible(true);
    await fetchPriceSuggestion(trade.itemType, trade.itemName);
  };

  const columns: ColumnsType<Trade> = [
    {
      title: '物品信息',
      key: 'item',
      render: (_, record) => (
        <Space>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: getRarityBgColor(record.itemRarity),
              border: `2px solid ${getRarityColor(record.itemRarity)}`,
            }}
          >
            <ShoppingOutlined style={{ color: getRarityColor(record.itemRarity) }} />
          </div>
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
      render: (price: number) => (
        <span style={{ color: '#faad14', fontWeight: 500 }}>
          <DollarOutlined /> {formatSilver(price)}
        </span>
      ),
      sorter: (a, b) => a.price - b.price,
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
      title: '卖家',
      dataIndex: 'sellerName',
      key: 'sellerName',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'listed' ? 'green' : 'default'}>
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
        <Button
          type="primary"
          size="small"
          icon={<ShoppingCartOutlined />}
          onClick={() => openBuyModal(record)}
          disabled={record.status !== 'listed'}
        >
          购买
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>交易市场</h1>
          <p style={{ color: '#999', margin: 0 }}>浏览和购买市场上的各种物品</p>
        </div>
        <Button type="primary" icon={<ShoppingOutlined />} onClick={() => navigate('/trades/list')}>
          上架物品
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            placeholder="搜索物品名称"
            prefix={<SearchOutlined />}
            style={{ width: 200 }}
            value={filters.keyword}
            onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
          />
          <Select
            placeholder="物品类型"
            style={{ width: 150 }}
            allowClear
            value={filters.itemType}
            onChange={(value) => setFilters({ ...filters, itemType: value })}
          >
            {Object.values(TradeType).map((type) => (
              <Select.Option key={type} value={type}>
                {getTradeTypeName(type)}
              </Select.Option>
            ))}
          </Select>
          <Select
            placeholder="稀有度"
            style={{ width: 120 }}
            allowClear
            value={filters.rarity}
            onChange={(value) => setFilters({ ...filters, rarity: value })}
          >
            {Object.values(Rarity).map((rarity) => (
              <Select.Option key={rarity} value={rarity}>
                {getRarityName(rarity)}
              </Select.Option>
            ))}
          </Select>
          <InputNumber
            placeholder="最低价格"
            style={{ width: 120 }}
            value={filters.minPrice}
            onChange={(value) => setFilters({ ...filters, minPrice: value as number | undefined })}
          />
          <InputNumber
            placeholder="最高价格"
            style={{ width: 120 }}
            value={filters.maxPrice}
            onChange={(value) => setFilters({ ...filters, maxPrice: value as number | undefined })}
          />
          <Button type="primary" onClick={() => fetchMarket()}>搜索</Button>
          <Button onClick={() => setFilters({ keyword: '', itemType: undefined, rarity: undefined, minPrice: undefined, maxPrice: undefined })}>
            重置
          </Button>
        </Space>
      </Card>

      <Card>
        {data.items.length > 0 ? (
          <List
            grid={{ gutter: 16, xs: 1, sm: 2, md: 3, lg: 4 }}
            dataSource={data.items}
            renderItem={(item) => (
              <List.Item key={item.id}>
                <Card
                  hoverable
                  style={{
                    borderLeft: `4px solid ${getRarityColor(item.itemRarity)}`,
                  }}
                  actions={[
                    <Button
                      type="primary"
                      size="small"
                      icon={<ShoppingCartOutlined />}
                      onClick={() => openBuyModal(item)}
                      disabled={item.status !== 'listed'}
                    >
                      购买
                    </Button>,
                  ]}
                >
                  <div style={{ marginBottom: 12 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        color: getRarityColor(item.itemRarity),
                        marginBottom: 4,
                      }}
                    >
                      {item.itemName}
                    </div>
                    <Space size={4}>
                      <Tag color={getRarityColor(item.itemRarity)} style={{ margin: 0, fontSize: 11 }}>
                        {getRarityName(item.itemRarity)}
                      </Tag>
                      <Tag color="blue" style={{ margin: 0, fontSize: 11 }}>
                        {getTradeTypeName(item.itemType)}
                      </Tag>
                    </Space>
                  </div>
                  <p style={{ color: '#666', fontSize: 12, marginBottom: 12 }}>
                    {item.description}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ color: '#666', fontSize: 12 }}>数量: {item.quantity}</div>
                      <div style={{ color: '#faad14', fontWeight: 600 }}>
                        <DollarOutlined /> {formatSilver(item.price * item.quantity)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: '#666', fontSize: 11 }}>卖家</div>
                      <div style={{ fontSize: 12 }}>{item.sellerName}</div>
                    </div>
                  </div>
                </Card>
              </List.Item>
            )}
          />
        ) : (
          <Empty title="暂无物品" description="市场上还没有任何物品，快来上架吧" />
        )}
      </Card>

      <ConfirmModal
        open={buyModalVisible}
        title="确认购买"
        content={
          <div>
            {selectedTrade && (
              <div>
                <p style={{ marginBottom: 16 }}>
                  确定要购买 <strong style={{ color: getRarityColor(selectedTrade.itemRarity) }}>
                    {selectedTrade.itemName}
                  </strong> 吗？
                </p>
                <Card size="small" style={{ marginBottom: 16 }}>
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="物品名称">
                      <span style={{ color: getRarityColor(selectedTrade.itemRarity) }}>
                        {selectedTrade.itemName}
                      </span>
                    </Descriptions.Item>
                    <Descriptions.Item label="稀有度">
                      {getRarityName(selectedTrade.itemRarity)}
                    </Descriptions.Item>
                    <Descriptions.Item label="数量">
                      {selectedTrade.quantity}
                    </Descriptions.Item>
                    <Descriptions.Item label="单价">
                      {formatSilver(selectedTrade.price)}
                    </Descriptions.Item>
                    <Descriptions.Item label="总价">
                      <span style={{ color: '#faad14', fontWeight: 500 }}>
                        {formatSilver(selectedTrade.price * selectedTrade.quantity)}
                      </span>
                    </Descriptions.Item>
                  </Descriptions>
                </Card>
                {priceSuggestion && (
                  <Card size="small" title="价格参考">
                    <div style={{ fontSize: 12 }}>
                      <div>建议价格范围: {formatSilver(priceSuggestion.minPrice)} - {formatSilver(priceSuggestion.maxPrice)}</div>
                      <div>平均价格: {formatSilver(priceSuggestion.avgPrice)}</div>
                      <div>最近成交: {priceSuggestion.recentSales} 笔</div>
                    </div>
                  </Card>
                )}
              </div>
            )}
          </div>
        }
        onOk={handleBuy}
        onCancel={() => {
          setBuyModalVisible(false);
          setSelectedTrade(null);
          setPriceSuggestion(null);
        }}
        okText="确认购买"
      />
    </div>
  );
};

export default Market;
