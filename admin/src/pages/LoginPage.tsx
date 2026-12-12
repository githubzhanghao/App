import { Button, Card, Form, Input, Typography, message } from "antd";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

export default function LoginPage() {
  const nav = useNavigate();

  const onFinish = async (values: { username: string; password: string }) => {
    try {
      const { data } = await api.post("/saas/auth/login", values);
      localStorage.setItem("saas_token", data.token);
      localStorage.setItem("saas_user", data.admin.username);
      message.success("登录成功");
      nav("/tenants");
    } catch {
      message.error("账号或密码错误");
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "linear-gradient(160deg, #f0faf4 0%, #e8f5ee 40%, #f7f7f7 100%)",
      }}
    >
      <Card style={{ width: 380 }} title="技术方后台登录">
        <Typography.Paragraph type="secondary">
          默认账号 admin / admin123（seed 可改）
        </Typography.Paragraph>
        <Form layout="vertical" onFinish={onFinish} initialValues={{ username: "admin" }}>
          <Form.Item name="username" label="账号" rules={[{ required: true }]}>
            <Input autoComplete="username" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            登录
          </Button>
        </Form>
      </Card>
    </div>
  );
}
