import { Layout, Menu, Typography, Button, Space } from "antd";
import {
  ShopOutlined,
  ClockCircleOutlined,
  GiftOutlined,
  LogoutOutlined,
} from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

const { Header, Sider, Content } = Layout;

export default function AdminLayout() {
  const nav = useNavigate();
  const loc = useLocation();
  const selected = loc.pathname.startsWith("/services")
    ? "services"
    : loc.pathname.startsWith("/packages")
      ? "packages"
      : "tenants";

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider theme="light" width={220}>
        <div style={{ padding: "16px 20px" }}>
          <Typography.Title level={4} style={{ margin: 0 }}>
            理发店 SaaS
          </Typography.Title>
          <Typography.Text type="secondary">技术方后台</Typography.Text>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selected]}
          onClick={({ key }) => nav(`/${key}`)}
          items={[
            { key: "tenants", icon: <ShopOutlined />, label: "门店/租户" },
            { key: "services", icon: <ClockCircleOutlined />, label: "服务时长模板" },
            { key: "packages", icon: <GiftOutlined />, label: "套餐模板" },
          ]}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: "#fff",
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            paddingInline: 24,
          }}
        >
          <Space>
            <Typography.Text type="secondary">
              {localStorage.getItem("saas_user") || "admin"}
            </Typography.Text>
            <Button
              icon={<LogoutOutlined />}
              onClick={() => {
                localStorage.removeItem("saas_token");
                localStorage.removeItem("saas_user");
                nav("/login");
              }}
            >
              退出
            </Button>
          </Space>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
