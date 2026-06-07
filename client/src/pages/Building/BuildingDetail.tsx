import React, { useState, useEffect } from 'react';
import { Card, Descriptions, Button, Space, Row, Col, Statistic, Progress, InputNumber, message, Tag } from 'antd';
import { ArrowLeftOutlined, BuildOutlined, RiseOutlined, DollarOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { buildingApi } from '@/services/api';
import { formatNumber, formatDuration, formatDateTime, getBuildingTypeName } from '@/utils/format';
import type { Building } from '@/types';
import Loading from '@/components/Common/Loading';
import ConfirmModal from '@/components/Common/ConfirmModal';
import { BuildingType } from '@shared/types';

const BuildingDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [building, setBuilding] = useState<Building | null>(null);
  const [contributeAmount, setContributeAmount] = useState<number | null>(1000);
  const [contributeModalVisible, setContributeModalVisible] = useState(false);
  const [upgradeModalVisible, setUpgradeModalVisible] = useState(false);

  useEffect(() => {
    if (id) {
      fetchBuildingDetail(id);
    }
  }, [id]);

  const fetchBuildingDetail = async (buildingId: string) => {
    setLoading(true);
    try {
      const data = await buildingApi.getMyBuildings();
      const found = data.find((b) => b.id === buildingId);
      setBuilding(found || null);
    } catch {
      message.error('获取建筑详情失败');
    } finally {
      setLoading(false);
    }
  };

  const handleContribute = async () => {
    if (!id || contributeAmount === null) return;
    try {
      const data = await buildingApi.contribute(id, contributeAmount);
      setBuilding(data);
      message.success(`贡献成功，已贡献 ${formatNumber(contributeAmount)} 银两`);
      setContributeModalVisible(false);
    } catch {
      message.error('贡献失败');
    }
  };

  const handleUpgrade = async () => {
    if (!id) return;
    try {
      const data = await buildingApi.upgrade(id);
      setBuilding(data);
      message.success('开始升级建筑');
      setUpgradeModalVisible(false);
    } catch {
      message.error('升级失败');
    }
  };

  if (loading) {
    return <Loading />;
  }

  if (!building) {
    return <div>建筑不存在</div>;
  }

  const stats = [
    {
      title: '当前等级',
      value: `${building.level} / ${building.maxLevel}`,
      icon: <BuildOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
    },
    {
      title: '总贡献',
      value: formatNumber(building.contribution),
      icon: <DollarOutlined style={{ fontSize: 24, color: '#faad14' }} />,
    },
    {
      title: '升级所需',
      value: formatNumber(building.upgradeCost),
      icon: <RiseOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
    },
    {
      title: '升级时间',
      value: formatDuration(building.upgradeTime),
      icon: <ClockCircleOutlined style={{ fontSize: 24, color: '#722ed1' }} />,
    },
  ];

  const canUpgrade = building.contribution >= building.upgradeCost &&
    !building.isUpgrading &&
    building.level < building.maxLevel;

  return (
    <div>
      <div className="page-header">
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
          返回
        </Button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <h1 style={{ margin: 0 }}>{building.name}</h1>
          <Tag color="blue" style={{ fontSize: 14, padding: '4px 12px' }}>
            {getBuildingTypeName(building.type as BuildingType)}
          </Tag>
          {building.isUpgrading && (
            <Tag color="processing" style={{ fontSize: 14, padding: '4px 12px' }}>
              升级中
            </Tag>
          )}
        </div>
        <p style={{ color: '#999', margin: '8px 0 0 0' }}>{building.description}</p>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {stats.map((stat, index) => (
          <Col xs={12} md={6} key={index}>
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#f0f5ff',
                  }}
                >
                  {stat.icon}
                </div>
                <Statistic title={stat.title} value={stat.value as string} />
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card title="升级进度" style={{ marginBottom: 24 }}>
        <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
          <span>当前贡献 / 升级所需</span>
          <span>
            {formatNumber(building.contribution)} / {formatNumber(building.upgradeCost)}
          </span>
        </div>
        <Progress
          percent={Math.round((building.contribution / building.upgradeCost) * 100)}
          strokeColor={{ from: '#108ee9', to: '#87d068' }}
        />
      </Card>

      <Card title="建筑操作" style={{ marginBottom: 24 }}>
        <Space wrap>
          <Button
            type="primary"
            icon={<DollarOutlined />}
            onClick={() => setContributeModalVisible(true)}
            disabled={building.isUpgrading || building.level >= building.maxLevel}
          >
            贡献银两
          </Button>
          <Button
            type="primary"
            icon={<RiseOutlined />}
            onClick={() => setUpgradeModalVisible(true)}
            disabled={!canUpgrade}
          >
            升级建筑
          </Button>
        </Space>
        <p style={{ color: '#666', marginTop: 16, marginBottom: 0 }}>
          {building.level >= building.maxLevel
            ? '建筑已达到最高等级'
            : building.isUpgrading
            ? '建筑正在升级中，请耐心等待'
            : canUpgrade
            ? '贡献已足够，可以升级建筑'
            : `还需贡献 ${formatNumber(building.upgradeCost - building.contribution)} 银两才能升级`}
        </p>
      </Card>

      <Card title="建筑信息">
        <Descriptions column={2} bordered>
          <Descriptions.Item label="建筑名称">{building.name}</Descriptions.Item>
          <Descriptions.Item label="建筑类型">{getBuildingTypeName(building.type as BuildingType)}</Descriptions.Item>
          <Descriptions.Item label="当前等级">{building.level}</Descriptions.Item>
          <Descriptions.Item label="最高等级">{building.maxLevel}</Descriptions.Item>
          <Descriptions.Item label="升级所需">{formatNumber(building.upgradeCost)} 银两</Descriptions.Item>
          <Descriptions.Item label="升级时间">{formatDuration(building.upgradeTime)}</Descriptions.Item>
          <Descriptions.Item label="建筑效果" span={2}>{building.effect}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{formatDateTime(building.createdAt)}</Descriptions.Item>
          <Descriptions.Item label="更新时间">{formatDateTime(building.updatedAt)}</Descriptions.Item>
        </Descriptions>
      </Card>

      <ConfirmModal
        open={contributeModalVisible}
        title="贡献银两"
        content={
          <div>
            <p style={{ marginBottom: 16 }}>请输入要贡献的银两数量：</p>
            <InputNumber
              min={1}
              max={1000000}
              value={contributeAmount}
              onChange={setContributeAmount}
              style={{ width: '100%' }}
              formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => Number(value?.replace(/\$\s?|(,*)/g, ''))}
            />
            <p style={{ marginTop: 16, color: '#666' }}>
              当前建筑贡献：{formatNumber(building.contribution)} / {formatNumber(building.upgradeCost)}
            </p>
          </div>
        }
        onOk={handleContribute}
        onCancel={() => setContributeModalVisible(false)}
        okText="确认贡献"
      />

      <ConfirmModal
        open={upgradeModalVisible}
        title="升级建筑"
        content={
          <div>
            <p>确定要升级 {building.name} 吗？</p>
            <p style={{ color: '#666' }}>
              升级时间：{formatDuration(building.upgradeTime)}
              <br />
              升级后等级：{building.level} → {building.level + 1}
            </p>
          </div>
        }
        onOk={handleUpgrade}
        onCancel={() => setUpgradeModalVisible(false)}
        okText="确认升级"
      />
    </div>
  );
};

export default BuildingDetail;
