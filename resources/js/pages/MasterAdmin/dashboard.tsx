import MasterAppLayout from "@/layouts/master-app-layout";
import { Order, Product } from "@/types";
import { Head } from "@inertiajs/react";
import { useState } from "react";
import {
  Flex,
  Box,
  Text,
  Card,
  Heading,
  Select,
  Button,
  Table,
  Badge,
} from "@radix-ui/themes";
import "@radix-ui/themes/styles.css";

/**
 * Dashboard component for Master Admin
 *
 * Displays key performance indicators (KPIs), sales trend, top products, and recent orders
 *
 * @returns {JSX.Element} The Dashboard component
 */


const Dashboard = () => {
  const [timeRange, setTimeRange] = useState<string>("week");

  // Sample data
  const revenueData = [12000, 19000, 15000, 8000, 12000, 14000, 18000];
  const orders: Order[] = [
    { id: "#1001", customer: "John Doe", date: "2023-10-01", amount: 120, status: "Delivered" },
    { id: "#1002", customer: "Jane Smith", date: "2023-10-02", amount: 89, status: "Shipped" },
    { id: "#1003", customer: "Bob Johnson", date: "2023-10-03", amount: 156, status: "Pending" },
  ];
  const topProducts: Product[] = [
    { id: 1, title: "Wireless Headphones", price: 89.99, images: [{ url: "/headPhones.jpg" }], sales: 1200, stock: 45 },
    { id: 2, title: "Smart Watch", price: 89.99, images: [{ url: "/headPhones.jpg" }], sales: 980, stock: 12 },
    { id: 3, title: "Bluetooth Speaker", price: 89.99, images: [{ url: "/headPhones.jpg" }], sales: 750, stock: 30 },
    { id: 1, title: "Wireless Headphones", price: 89.99, images: Array({ url: "/headPhones.jpg" }), sales: 1200, stock: 45 },
    { id: 2, title: "Smart Watch", price: 89.99, images: Array({ url: "/headPhones.jpg" }), sales: 980, stock: 12 },
    { id: 3, title: "Bluetooth Speaker", price: 89.99, images: Array({ url: "/headPhones.jpg" }), sales: 750, stock: 30 },
  ];

  const handleTimeRangeChange = (value: string) => setTimeRange(value);

  return (
    <MasterAppLayout>
      <Head title="Dashboard" />
      <Box className="min-h-screen p-4 md:p-8">
        {/* Header */}
        <Flex justify="between" align="center" mb="6">
          <Heading as="h1" size="6" weight="bold">
            Dashboard
          </Heading>
          <Flex gap="2">
            <Select.Root value={timeRange} onValueChange={setTimeRange}>
              <Select.Trigger />
              <Select.Content>
                <Select.Item value="day">Today</Select.Item>
                <Select.Item value="week">This Week</Select.Item>
                <Select.Item value="month">This Month</Select.Item>
              </Select.Content>
            </Select.Root>
            <Button variant="solid">Export</Button>
          </Flex>
        </Flex>


        {/* KPI Cards */}
        <Flex gap="4" mb="6" direction="row" className="w-full md:flex-row">
          <Card size="2" className="flex-1">
            <Flex direction="column" gap="1">
              <Text color="gray">Total Revenue</Text>
              <Heading size="5">$24,500</Heading>
              <Text color="green">↑ 12% from last week</Text>
            </Flex>
          </Card>
          <Card size="2" className="flex-1">
            <Flex direction="column" gap="1">
              <Text color="gray">Orders</Text>
              <Heading size="5">1,240</Heading>
              <Text color="green">↑ 8% from last week</Text>
            </Flex>
          </Card>
          <Card size="2" className="flex-1">
            <Flex direction="column" gap="1">
              <Text color="gray">Avg. Order Value</Text>
              <Heading size="5">$89.23</Heading>
              <Text color="red">↓ 3% from last week</Text>
            </Flex>
          </Card>
          <Card size="2" className="flex-1">
            <Flex direction="column" gap="1">
              <Text color="gray">Conversion Rate</Text>
              <Heading size="5">3.2%</Heading>
              <Text color="green">↑ 1.5% from last week</Text>
            </Flex>
          </Card>
        </Flex>
        {/* Charts & Tables */}
        <Flex direction="column" gap="6" mb="6" className="lg:flex-row">
          {/* Sales Trend (Mock Chart) */}
          <Card size="2" className="lg:flex-2">
            <Heading as="h3" size="4" mb="4">
              Sales Trend
            </Heading>
            <Box className="h-64 bg-gray-3 rounded flex items-center justify-center">
              <Text color="gray">Line Chart Visualization</Text>
            </Box>
          </Card>

          {/* Top Products */}
          <Card size="2" className="lg:flex-1">
            <Heading as="h3" size="4" mb="4">
              Top Products
            </Heading>
            <Flex direction="column" gap="4">
              {topProducts.map((product) => (
                <Flex key={product.id} justify="between" align="center">
                  <Text>{product.title}</Text>
                  <Text weight="bold">${product.sales}</Text>
                </Flex>
              ))}
            </Flex>
          </Card>
        </Flex>

        {/* Recent Orders Table */}
        <Card size="2">
          <Heading as="h3" size="4" mb="4">
            Recent Orders
          </Heading>
          <Table.Root>
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell>Order ID</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Customer</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Date</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Amount</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Status</Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {orders.map((order) => (
                <Table.Row key={order.id}>
                  <Table.RowHeaderCell>{order.id}</Table.RowHeaderCell>
                  <Table.Cell>{order.customer}</Table.Cell>
                  <Table.Cell>{order.date}</Table.Cell>
                  <Table.Cell>${order.amount}</Table.Cell>
                  <Table.Cell>
                    <Badge
                      color={
                        order.status === "Delivered"
                          ? "green"
                          : order.status === "Shipped"
                            ? "blue"
                            : "yellow"
                      }
                    >
                      {order.status}
                    </Badge>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Card>
      </Box>
    </MasterAppLayout>
  );
};
/*******  55b732b3-fa0f-4b39-9d22-a78e14f19301  *******/

export default Dashboard;