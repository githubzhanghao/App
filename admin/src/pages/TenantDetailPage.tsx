import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  Modal,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import api from "../services/api";
import dayjs from "dayjs";

export default function TenantDetailPage() {
  const { id } = useParams();
  const [tenant, setTenant] = useState<Record<string, unknown> | null>(null);
  const [members, setMembers] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [queue, setQueue] = useState([]);
  const [bossOpen, setBossOpen] = useState(false);
  const [form] = Form.useForm();

  const load = async () => {
    const [t, m, l, q] = await Promise.all([
      api.get(`/saas/tenants/${id}`),
      api.get(`/saas/tenants/${id}/members`),
      api.get(`/saas/tenants/${id}/ledger`),
      api.get(`/saas/tenants/${id}/queue`),
    ]);
    setTenant(t.data.tenant);
    setMembers(m.data.members);
    setLedger(l.data.entries);
    setQueue(q.data.tickets);
  };

  useEffect(() => {
    load().catch(() => message.error("加载失败"));
  }, [id]);

  if (!tenant) return null;

  const toggleStatus = async () => {
    const next = tenant.status === "active" ? "disabled" : "active";
    await api.patch(`/saas/tenants/${id}`, { status: next });
    message.success(next === "active" ? "已启用" : "已停用");
    load();
  };

  const setBoss = async () => {
    const v = await form.validateFields();
    await api.post(`/saas/tenants/${id}/boss`, { phone: v.phone, nickname: v.nickname });
    message.success("已设置老板");
    setBossOpen(false);
    load();
  };

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card
        title={String(tenant.store_name)}
        extra={
          <Space>
            <Button onClick={() => setBossOpen(true)}>设置老板</Button>
            <Button onClick={toggleStatus}>
              {tenant.status === "active" ? "停用" : "启用"}
            </Button>
          </Space>
        }
      >
        <Descriptions column={2}>
          <Descriptions.Item label="店长">{String(tenant.owner_name)}</Descriptions.Item>
          <Descriptions.Item label="手机">{String(tenant.owner_phone)}</Descriptions.Item>
          <Descriptions.Item label="地址">
            {`${tenant.province || ""}${tenant.city || ""}${tenant.district || ""}${tenant.address_detail || ""}`}
          </Descriptions.Item>
          <Descriptions.Item label="状态">
            {tenant.status === "active" ? <Tag color="success">启用</Tag> : <Tag>停用</Tag>}
          </Descriptions.Item>
          <Descriptions.Item label="入住费">
            {(Number(tenant.onboarding_fee_cents) / 100).toFixed(0)} 元
          </Descriptions.Item>
          <Descriptions.Item label="年费">
            {(Number(tenant.yearly_fee_cents) / 100).toFixed(0)} 元
          </Descriptions.Item>
          <Descriptions.Item label="开通">
            {tenant.opened_at ? dayjs(String(tenant.opened_at)).format("YYYY-MM-DD") : "-"}
          </Descriptions.Item>
          <Descriptions.Item label="到期">
            {tenant.expires_at ? dayjs(String(tenant.expires_at)).format("YYYY-MM-DD") : "-"}
          </Descriptions.Item>
          <Descriptions.Item label="扣次码">{String(tenant.checkout_code)}</Descriptions.Item>
          <Descriptions.Item label="门店码路径" span={2}>
            <Typography.Text copyable code>
              {`pages/customer/take/take?tenantId=${tenant.id}`}
            </Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="扣次码路径" span={2}>
            <Typography.Text copyable code>
              {`pages/customer/checkout/checkout?checkoutCode=${tenant.checkout_code}`}
            </Typography.Text>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card>
        <Tabs
          items={[
            {
              key: "members",
              label: "会员",
              children: (
                <Table
                  rowKey="id"
                  dataSource={members}
                  columns={[
                    { title: "昵称", dataIndex: "nickname" },
                    { title: "手机", dataIndex: "phone" },
                    { title: "剩余次数", dataIndex: "remaining_visits" },
                  ]}
                />
              ),
            },
            {
              key: "ledger",
              label: "流水",
              children: (
                <Table
                  rowKey="id"
                  dataSource={ledger}
                  columns={[
                    { title: "类型", dataIndex: "entry_type" },
                    { title: "手机", dataIndex: "phone" },
                    { title: "金额(分)", dataIndex: "amount_cents" },
                    { title: "次数变化", dataIndex: "visit_delta" },
                    {
                      title: "时间",
                      dataIndex: "created_at",
                      render: (v) => dayjs(v).format("YYYY-MM-DD HH:mm"),
                    },
                  ]}
                />
              ),
            },
            {
              key: "queue",
              label: "排队历史",
              children: (
                <Table
                  rowKey="id"
                  dataSource={queue}
                  columns={[
                    { title: "号", dataIndex: "ticket_no" },
                    { title: "服务", dataIndex: "service_type" },
                    { title: "状态", dataIndex: "status" },
                    { title: "手机", dataIndex: "phone" },
                    {
                      title: "时间",
                      dataIndex: "created_at",
                      render: (v) => dayjs(v).format("YYYY-MM-DD HH:mm"),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal title="设置门店老板" open={bossOpen} onOk={setBoss} onCancel={() => setBossOpen(false)}>
        <Form form={form} layout="vertical">
          <Form.Item name="phone" label="手机号" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="nickname" label="昵称">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
