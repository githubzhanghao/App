import { useEffect, useState } from "react";
import { Form, Input, InputNumber, Modal, Table, Button, message } from "antd";
import api from "../services/api";

export default function ServiceTemplatesPage() {
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [form] = Form.useForm();

  const load = async () => {
    const { data } = await api.get("/saas/templates/services");
    setRows(data.services);
  };

  useEffect(() => {
    load().catch(() => message.error("加载失败"));
  }, []);

  const save = async () => {
    const v = await form.validateFields();
    await api.patch(`/saas/templates/services/${editing!.id}`, {
      name: v.name,
      durationMinutes: v.durationMinutes,
    });
    message.success("已保存");
    setEditing(null);
    load();
  };

  return (
    <div>
      <h2>通用服务时长模板</h2>
      <Table
        rowKey="id"
        dataSource={rows}
        columns={[
          { title: "编码", dataIndex: "code" },
          { title: "名称", dataIndex: "name" },
          { title: "预估时长(分)", dataIndex: "duration_minutes" },
          {
            title: "操作",
            render: (_, r) => (
              <Button
                type="link"
                onClick={() => {
                  setEditing(r as Record<string, unknown>);
                  form.setFieldsValue({
                    name: (r as { name: string }).name,
                    durationMinutes: (r as { duration_minutes: number }).duration_minutes,
                  });
                }}
              >
                编辑
              </Button>
            ),
          },
        ]}
      />
      <Modal title="编辑服务模板" open={!!editing} onOk={save} onCancel={() => setEditing(null)}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="durationMinutes" label="时长(分钟)" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
