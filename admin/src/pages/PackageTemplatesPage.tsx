import { useEffect, useState } from "react";
import { Button, Form, Input, InputNumber, Modal, Space, Switch, Table, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import api from "../services/api";

export default function PackageTemplatesPage() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const load = async () => {
    const { data } = await api.get("/saas/templates/packages");
    setRows(data.packages);
  };

  useEffect(() => {
    load().catch(() => message.error("加载失败"));
  }, []);

  const create = async () => {
    const v = await form.validateFields();
    await api.post("/saas/templates/packages", {
      name: v.name,
      amountCents: Math.round(v.amountYuan * 100),
      visitCount: v.visitCount,
      isDefault: !!v.isDefault,
    });
    message.success("已添加");
    setOpen(false);
    form.resetFields();
    load();
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, width: "100%", justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>通用套餐模板</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          新增模板
        </Button>
      </Space>
      <Table
        rowKey="id"
        dataSource={rows}
        columns={[
          { title: "名称", dataIndex: "name" },
          {
            title: "金额(元)",
            dataIndex: "amount_cents",
            render: (v) => (v / 100).toFixed(0),
          },
          { title: "次数", dataIndex: "visit_count" },
          {
            title: "默认",
            dataIndex: "is_default",
            render: (v) => (v ? "是" : ""),
          },
        ]}
      />
      <Modal title="新增套餐模板" open={open} onOk={create} onCancel={() => setOpen(false)}>
        <Form form={form} layout="vertical" initialValues={{ amountYuan: 300, visitCount: 15 }}>
          <Form.Item name="name" label="名称" rules={[{ required: true }]} initialValue="300元/15次">
            <Input />
          </Form.Item>
          <Form.Item name="amountYuan" label="金额(元)" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="visitCount" label="次数" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="isDefault" label="设为默认" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
