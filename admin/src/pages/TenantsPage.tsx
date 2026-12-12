import { useEffect, useState } from "react";
import { Button, Form, Input, InputNumber, Modal, Space, Table, Tag, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import dayjs from "dayjs";

type Tenant = {
  id: string;
  store_name: string;
  owner_name: string;
  owner_phone: string;
  province: string;
  city: string;
  district: string;
  address_detail: string;
  onboarding_fee_cents: number;
  yearly_fee_cents: number;
  opened_at: string;
  expires_at: string;
  status: "active" | "disabled";
};

export default function TenantsPage() {
  const [rows, setRows] = useState<Tenant[]>([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const nav = useNavigate();

  const load = async () => {
    const { data } = await api.get("/saas/tenants");
    setRows(data.tenants);
  };

  useEffect(() => {
    load().catch(() => message.error("加载失败"));
  }, []);

  const create = async () => {
    const v = await form.validateFields();
    await api.post("/saas/tenants", {
      storeName: v.storeName,
      ownerName: v.ownerName,
      ownerPhone: v.ownerPhone,
      province: v.province || "",
      city: v.city || "",
      district: v.district || "",
      addressDetail: v.addressDetail || "",
      onboardingFeeCents: Math.round((v.onboardingFeeYuan || 0) * 100),
      yearlyFeeCents: Math.round((v.yearlyFeeYuan || 0) * 100),
      openedAt: dayjs().toISOString(),
      expiresAt: dayjs().add(1, "year").toISOString(),
    });
    message.success("已创建门店");
    setOpen(false);
    form.resetFields();
    load();
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, width: "100%", justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>门店 / 租户</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          新开门店
        </Button>
      </Space>
      <Table
        rowKey="id"
        dataSource={rows}
        columns={[
          { title: "店名", dataIndex: "store_name" },
          { title: "店长", dataIndex: "owner_name" },
          { title: "手机", dataIndex: "owner_phone" },
          {
            title: "地址",
            render: (_, r) => `${r.province}${r.city}${r.district}${r.address_detail}`,
          },
          {
            title: "年费(元)",
            render: (_, r) => (r.yearly_fee_cents / 100).toFixed(0),
          },
          {
            title: "到期",
            dataIndex: "expires_at",
            render: (v) => (v ? dayjs(v).format("YYYY-MM-DD") : "-"),
          },
          {
            title: "状态",
            dataIndex: "status",
            render: (s) =>
              s === "active" ? <Tag color="success">启用</Tag> : <Tag>停用</Tag>,
          },
          {
            title: "操作",
            render: (_, r) => (
              <Button type="link" onClick={() => nav(`/tenants/${r.id}`)}>
                详情
              </Button>
            ),
          },
        ]}
      />

      <Modal title="新开门店" open={open} onOk={create} onCancel={() => setOpen(false)} width={640}>
        <Form form={form} layout="vertical">
          <Form.Item name="storeName" label="店名" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="ownerName" label="店长名" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="ownerPhone" label="店长手机" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Space wrap style={{ display: "flex" }}>
            <Form.Item name="province" label="省">
              <Input />
            </Form.Item>
            <Form.Item name="city" label="市">
              <Input />
            </Form.Item>
            <Form.Item name="district" label="区">
              <Input />
            </Form.Item>
          </Space>
          <Form.Item name="addressDetail" label="详细地址">
            <Input />
          </Form.Item>
          <Space>
            <Form.Item name="onboardingFeeYuan" label="入住费(元)" initialValue={2000}>
              <InputNumber min={0} />
            </Form.Item>
            <Form.Item name="yearlyFeeYuan" label="年费(元)" initialValue={1200}>
              <InputNumber min={0} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
