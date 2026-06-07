import React, { useState, useEffect } from 'react';
import { Form, Input, Select, InputNumber, Button, Card, Space, message, Row, Col } from 'antd';
import { ArrowLeftOutlined, SaveOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { tradeApi } from '@/services/api';
import type { ListItemRequest, PriceSuggestion } from '@/types';
import { getRarityColor, getRarityName, getTradeTypeName } from '@/utils/format';
import { Rarity, TradeType } from '@shared/types';

const ListItem: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const [priceSuggestion, setPriceSuggestion] = useState<PriceSuggestion | null>(null);

  const itemType = Form.useWatch('itemType', form);
  const itemName = Form.useWatch('itemName', form);

  useEffect(() => {
    if (itemType && itemName) {
      fetchPriceSuggestion(itemType, itemName);
    } else {
      setPriceSuggestion(null);
    }
  }, [itemType, itemName]);

  const fetchPriceSuggestion = async (type: string, name: string) => {
    try {
      const data = await tradeApi.getPriceSuggestion(type, name);
      setPriceSuggestion(data);
    } catch {
      setPriceSuggestion(null);
    }
  };

  const handleSubmit = async (values: ListItemRequest) => {
    setLoading(true);
    try {
      await tradeApi.listItem(values);
      message.success('物品上架成功');
      navigate('/trades/market');
    } catch {
      message.error('物品上架失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
          返回
        </Button>
        <h1>上架物品</h1>
        <p style={{ color: '#999', margin: '8px 0 0 0' }}>
          将您的物品上架到交易市场出售
        </p>
      </div>

      <Row gutter={16}>
        <Col xs={24} md={16}>
          <Card>
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              initialValues={{
                itemType: TradeType.PILL,
                itemRarity: Rarity.COMMON,
                quantity: 1,
                price: 100,
              }}
              style={{ maxWidth: 600 }}
            >
              <Form.Item
                name="itemType"
                label="物品类型"
                rules={[{ required: true, message: '请选择物品类型' }]}
              >
                <Select placeholder="请选择物品类型" size="large">
                  {Object.values(TradeType).map((type) => (
                    <Select.Option key={type} value={type}>
                      {getTradeTypeName(type)}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                name="itemName"
                label="物品名称"
                rules={[
                  { required: true, message: '请输入物品名称' },
                  { min: 2, max: 50, message: '物品名称长度为2-50个字符' },
                ]}
              >
                <Input placeholder="请输入物品名称" size="large" />
              </Form.Item>

              <Form.Item
                name="itemRarity"
                label="物品稀有度"
                rules={[{ required: true, message: '请选择物品稀有度' }]}
              >
                <Select placeholder="请选择物品稀有度" size="large">
                  {Object.values(Rarity).map((rarity) => (
                    <Select.Option key={rarity} value={rarity}>
                      <span style={{ color: getRarityColor(rarity) }}>
                        {getRarityName(rarity)}
                      </span>
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="quantity"
                    label="物品数量"
                    rules={[{ required: true, message: '请输入物品数量' }]}
                  >
                    <InputNumber
                      placeholder="数量"
                      min={1}
                      max={9999}
                      style={{ width: '100%' }}
                      size="large"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="price"
                    label="单价（银两）"
                    rules={[{ required: true, message: '请输入单价' }]}
                  >
                    <InputNumber
                      placeholder="单价"
                      min={1}
                      style={{ width: '100%' }}
                      size="large"
                      formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                      parser={(value) => Number(value?.replace(/\$\s?|(,*)/g, '')) as 1}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                name="description"
                label="物品描述"
                rules={[
                  { required: true, message: '请输入物品描述' },
                  { min: 5, max: 200, message: '物品描述长度为5-200个字符' },
                ]}
              >
                <Input.TextArea
                  placeholder="请描述物品的属性和用途"
                  rows={4}
                  showCount
                  maxLength={200}
                />
              </Form.Item>

              <Form.Item>
                <Space>
                  <Button type="primary" htmlType="submit" loading={loading} icon={<SaveOutlined />} size="large">
                    立即上架
                  </Button>
                  <Button size="large" onClick={() => navigate(-1)}>
                    取消
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card title="价格参考" extra={<InfoCircleOutlined style={{ color: '#1890ff' }} />}>
            {priceSuggestion ? (
              <div>
                <Card size="small" style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>建议价格范围</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: '#1890ff' }}>
                    {priceSuggestion.minPrice.toLocaleString()} - {priceSuggestion.maxPrice.toLocaleString()}
                  </div>
                </Card>
                <Card size="small" style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>平均价格</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: '#52c41a' }}>
                    {priceSuggestion.avgPrice.toLocaleString()}
                  </div>
                </Card>
                <Card size="small" style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>中位数价格</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: '#722ed1' }}>
                    {priceSuggestion.medianPrice.toLocaleString()}
                  </div>
                </Card>
                <Card size="small">
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>最近成交</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: '#faad14' }}>
                    {priceSuggestion.recentSales} 笔
                  </div>
                </Card>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
                输入物品类型和名称后显示价格参考
              </div>
            )}
          </Card>

          <Card title="上架须知" style={{ marginTop: 16 }}>
            <ul style={{ paddingLeft: 20, margin: 0, color: '#666', fontSize: 13 }}>
              <li style={{ marginBottom: 8 }}>物品上架后不可修改价格和数量</li>
              <li style={{ marginBottom: 8 }}>交易成功后将自动扣除手续费</li>
              <li style={{ marginBottom: 8 }}>上架物品需要支付一定的保证金</li>
              <li style={{ marginBottom: 8 }}>恶意哄抬物价将被处罚</li>
            </ul>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default ListItem;
