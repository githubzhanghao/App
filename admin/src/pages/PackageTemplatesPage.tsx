import { useEffect, useState } from "react";
import { Button, Form, Input, InputNumber, Modal, Space, Switch, Table, Tag, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import api from "../services/api";

type PackageRow = {
  id: string;
  name: string;
  amount_cents: number;
  visit_count: number;
  is_default: number;
};

export default function PackageTemplatesPage() {
  const [rows, setRows] = useState<PackageRow[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PackageRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const load = async () => {
    const { data } = await api.get("/saas/templates/packages");
    setRows(data.packages);
  };

  useEffect(() => {
    load().catch(() => message.error("加载失败"));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({
      name: "300元/15次",
      amountYuan: 300,
      visitCount: 15,
      isDefault: false,
    });
    setOpen(true);
  };

  const openEdit = (row: PackageRow) => {
    setEditing(row);
    form.setFieldsValue({
      name: row.name,
      amountYuan: row.amount_cents / 100,
      visitCount: row.visit_count,
      isDefault: !!row.is_default,
    });
    setOpen(true);
  };

  const save = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      const payload = {
        name: v.name,
        amountCents: Math.round(Number(v.amountYuan) * 100),
        visitCount: Number(v.visitCount),
        isDefault: !!v.isDefault,
      };
      if (editing) {
        await api.patch(`/saas/templates/packages/${editing.id}`, payload);
        message.success("已更新");
      } else {
        await api.post("/saas/templates/packages", payload);
        message.success("已添加");
      }
      setOpen(false);
      setEditing(null);
      form.resetFields();
      await load();
    } catch {
      message.error(editing ? "更新失败" : "添加失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, width: "100%", justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>通用套餐模板</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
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
            render: (v: number) => (v / 100).toFixed(0),
          },
          { title: "次数", dataIndex: "visit_count" },
          {
            title: "默认",
            dataIndex: "is_default",
            render: (v: number) => (v ? <Tag color="success">默认</Tag> : ""),
          },
          {
            title: "操作",
            width: 100,
            render: (_, row) => (
              <Button type="link" onClick={() => openEdit(row)}>
                编辑
              </Button>
            ),
          },
        ]}
      />
      <Modal
        title={editing ? "编辑套餐模板" : "新增套餐模板"}
        open={open}
        onOk={save}
        confirmLoading={saving}
        onCancel={() => {
          setOpen(false);
          setEditing(null);
        }}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如 300元/15次" />
          </Form.Item>
          <Form.Item
            name="amountYuan"
            label="金额(元)"
            rules={[{ required: true, message: "请输入金额" }]}
          >
            <InputNumber min={0} precision={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="visitCount"
            label="次数"
            rules={[{ required: true, message: "请输入次数" }]}
          >
            <InputNumber min={1} precision={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="isDefault" label="设为默认" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
