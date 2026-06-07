import React, { useState, useEffect } from 'react';
import { Card, Descriptions, Button, Space, Row, Col, Statistic, List, Tag, Progress, message } from 'antd';
import { ArrowLeftOutlined, DownloadOutlined, UserOutlined, BuildOutlined, ThunderboltOutlined, TrophyOutlined, LineChartOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { reportApi } from '@/services/api';
import { formatNumber, formatDate, getBuildingTypeName } from '@/utils/format';
import type { WeeklyReport } from '@/types';
import Loading from '@/components/Common/Loading';
import { BuildingType } from '@shared/types';

const ReportDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<WeeklyReport | null>(null);

  useEffect(() => {
    if (id) {
      fetchReportDetail(id);
    }
  }, [id]);

  const fetchReportDetail = async (reportId: string) => {
    setLoading(true);
    try {
      const data = await reportApi.getReport(reportId);
      setReport(data);
    } catch {
      message.error('获取报告详情失败');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    if (!id) return;
    try {
      await reportApi.exportPDF(id);
      message.success('报告导出成功');
    } catch {
      message.error('报告导出失败');
    }
  };

  if (loading) {
    return <Loading />;
  }

  if (!report) {
    return <div>报告不存在</div>;
  }

  const discipleGrowthOption = {
    title: { text: '弟子增长趋势', left: 'center' },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: report.data.discipleGrowth.map((item) => item.date),
    },
    yAxis: { type: 'value' },
    series: [
      {
        data: report.data.discipleGrowth.map((item) => item.count),
        type: 'line',
        smooth: true,
        areaStyle: {},
      },
    ],
  };

  const taskRevenueOption = {
    title: { text: '任务收入', left: 'center' },
    tooltip: { trigger: 'axis' },
    legend: { data: ['经验', '贡献', '银两'], bottom: 0 },
    xAxis: {
      type: 'category',
      data: report.data.taskRevenue.map((item) => item.date),
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '经验',
        type: 'bar',
        data: report.data.taskRevenue.map((item) => item.exp),
      },
      {
        name: '贡献',
        type: 'bar',
        data: report.data.taskRevenue.map((item) => item.contribution),
      },
      {
        name: '银两',
        type: 'bar',
        data: report.data.taskRevenue.map((item) => item.silver),
      },
    ],
  };

  const powerRadarOption = {
    title: { text: '战力分布', left: 'center' },
    tooltip: {},
    radar: {
      indicator: [
        { name: '攻击', max: 10000 },
        { name: '防御', max: 10000 },
        { name: '内功', max: 10000 },
        { name: '剑法', max: 10000 },
        { name: '拳法', max: 10000 },
        { name: '速度', max: 10000 },
      ],
    },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: [
              report.data.powerRadar.attack,
              report.data.powerRadar.defense,
              report.data.powerRadar.internal,
              report.data.powerRadar.sword,
              report.data.powerRadar.fist,
              report.data.powerRadar.speed,
            ],
            name: '当前战力',
          },
        ],
      },
    ],
  };

  const totalDiscipleGrowth = report.data.discipleGrowth.reduce((sum, item) => sum + item.count, 0);
  const totalExp = report.data.taskRevenue.reduce((sum, item) => sum + item.exp, 0);
  const totalContribution = report.data.taskRevenue.reduce((sum, item) => sum + item.contribution, 0);
  const totalSilver = report.data.taskRevenue.reduce((sum, item) => sum + item.silver, 0);
  const totalPower =
    report.data.powerRadar.attack +
    report.data.powerRadar.defense +
    report.data.powerRadar.internal +
    report.data.powerRadar.sword +
    report.data.powerRadar.fist +
    report.data.powerRadar.speed;

  const stats = [
    {
      title: '弟子增长',
      value: `+${totalDiscipleGrowth}`,
      icon: <UserOutlined style={{ fontSize: 24, color: '#52c41a' }} />,
    },
    {
      title: '总经验',
      value: formatNumber(totalExp),
      icon: <ThunderboltOutlined style={{ fontSize: 24, color: '#722ed1' }} />,
    },
    {
      title: '总贡献',
      value: formatNumber(totalContribution),
      icon: <BuildOutlined style={{ fontSize: 24, color: '#1890ff' }} />,
    },
    {
      title: '总银两',
      value: formatNumber(totalSilver),
      icon: <TrophyOutlined style={{ fontSize: 24, color: '#faad14' }} />,
    },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
            返回
          </Button>
          <h1 style={{ margin: '8px 0 0 0' }}>
            门派周报 - {formatDate(report.weekStart)} ~ {formatDate(report.weekEnd)}
          </h1>
        </div>
        <Button type="primary" icon={<DownloadOutlined />} onClick={handleExport}>
          导出PDF
        </Button>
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

      <Card title="本周总结" style={{ marginBottom: 24 }}>
        <p style={{ lineHeight: 1.8, color: '#666', margin: 0 }}>{report.data.summary}</p>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={12}>
          <Card>
            <ReactECharts option={discipleGrowthOption} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card>
            <ReactECharts option={powerRadarOption} style={{ height: 300 }} />
          </Card>
        </Col>
      </Row>

      <Card title="任务收入趋势" style={{ marginBottom: 24 }}>
        <ReactECharts option={taskRevenueOption} style={{ height: 350 }} />
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card title="建筑贡献">
            {report.data.buildingContribution.length > 0 ? (
              <List
                dataSource={report.data.buildingContribution}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={<BuildOutlined style={{ color: '#1890ff', fontSize: 20 }} />}
                      title={
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span>{getBuildingTypeName(item.type as BuildingType)}</span>
                          <Tag color="blue">Lv.{item.level}</Tag>
                        </div>
                      }
                      description={
                        <div>
                          <div style={{ marginBottom: 4 }}>
                            总贡献: {formatNumber(item.totalContribution)}
                          </div>
                          <Progress
                            percent={Math.min(100, (item.totalContribution / (item.level * 10000)) * 100)}
                            size="small"
                          />
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
                暂无建筑数据
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card title="战力详情">
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="总战力" span={1}>
                <span style={{ fontWeight: 600, color: '#1890ff', fontSize: 18 }}>
                  {formatNumber(totalPower)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="攻击">
                <Space>
                  <Progress
                    percent={(report.data.powerRadar.attack / 10000) * 100}
                    size="small"
                    style={{ width: 150 }}
                  />
                  <span>{formatNumber(report.data.powerRadar.attack)}</span>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="防御">
                <Space>
                  <Progress
                    percent={(report.data.powerRadar.defense / 10000) * 100}
                    size="small"
                    style={{ width: 150 }}
                  />
                  <span>{formatNumber(report.data.powerRadar.defense)}</span>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="内功">
                <Space>
                  <Progress
                    percent={(report.data.powerRadar.internal / 10000) * 100}
                    size="small"
                    style={{ width: 150 }}
                  />
                  <span>{formatNumber(report.data.powerRadar.internal)}</span>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="剑法">
                <Space>
                  <Progress
                    percent={(report.data.powerRadar.sword / 10000) * 100}
                    size="small"
                    style={{ width: 150 }}
                  />
                  <span>{formatNumber(report.data.powerRadar.sword)}</span>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="拳法">
                <Space>
                  <Progress
                    percent={(report.data.powerRadar.fist / 10000) * 100}
                    size="small"
                    style={{ width: 150 }}
                  />
                  <span>{formatNumber(report.data.powerRadar.fist)}</span>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="速度">
                <Space>
                  <Progress
                    percent={(report.data.powerRadar.speed / 10000) * 100}
                    size="small"
                    style={{ width: 150 }}
                  />
                  <span>{formatNumber(report.data.powerRadar.speed)}</span>
                </Space>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default ReportDetail;
