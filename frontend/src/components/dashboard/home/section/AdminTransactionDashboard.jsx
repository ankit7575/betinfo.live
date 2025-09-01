import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  getAllUserTransactions,
  // updateTransactionStatus,
} from '../../../../actions/transactionAction';
import {
  Table,
  Spinner,
  Alert,
  Card,
  Row,
  Col,
  Form,
  Button,
} from 'react-bootstrap';
import { Helmet } from 'react-helmet';
import './AdminTransactionDashboard.css';

const AdminTransactionDashboard = () => {
  const dispatch = useDispatch();

  // Raw transaction state
  const transactionData = useSelector((state) => state.transaction || {});

  // Derived stable userTransactions array
  const userTransactions = useMemo(() => {
    return (
      transactionData.userTransactions ||
      transactionData.allTransactions ||
      []
    );
  }, [
    transactionData.userTransactions,
    transactionData.allTransactions,
  ]);

  const loading = transactionData.loading;
  const error = transactionData.error;

  // Filter state
  const [statusFilter, setStatusFilter] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [emailFilter, setEmailFilter] = useState('');

  useEffect(() => {
    dispatch(getAllUserTransactions());
  }, [dispatch]);

  // Flatten all user transactions into one array
  const flattened = useMemo(() => {
    return userTransactions.flatMap((user) =>
      Array.isArray(user.transactions)
        ? user.transactions.map((tx) => ({
            ...tx,
            userEmail: user.userId,
          }))
        : []
    );
  }, [userTransactions]);

  // Sort by transaction date (latest first)
  const sorted = useMemo(() => {
    const getTime = (val) => {
      if (!val) return 0;
      const raw = val.$date ?? val;
      const d = new Date(raw);
      return isNaN(d.getTime()) ? 0 : d.getTime();
    };
    return [...flattened].sort(
      (a, b) => getTime(b.transactionDate) - getTime(a.transactionDate)
    );
  }, [flattened]);

  // Latest 7 for top card
  const latest7 = sorted.slice(0, 7);

  // Apply filters
  const filtered = useMemo(() => {
    return sorted.filter((tx) => {
      const matchesStatus = statusFilter
        ? tx.status?.toLowerCase() === statusFilter.toLowerCase()
        : true;
      const matchesPlan = planFilter
        ? tx.plan?.name === planFilter
        : true;
      const matchesEmail = emailFilter
        ? tx.userEmail.toLowerCase().includes(emailFilter.toLowerCase())
        : true;
      return matchesStatus && matchesPlan && matchesEmail;
    });
  }, [sorted, statusFilter, planFilter, emailFilter]);

  // Extract unique plan names for filter dropdown
  const planOptions = useMemo(() => {
    const names = new Set(sorted.map((tx) => tx.plan?.name).filter(Boolean));
    return Array.from(names);
  }, [sorted]);

  // Date formatter
  const formatDate = (val) => {
    if (!val) return '-';
    const raw = val.$date ?? val;
    const d = new Date(raw);
    return isNaN(d.getTime()) ? '-' : d.toLocaleString();
  };

  return (
    <div className="admin-transaction-dashboard container-xxl py-4">
      <Helmet>
        <title>Manage Transactions - Admin</title>
      </Helmet>

      <div className="dashboard-header d-flex flex-wrap justify-content-between align-items-center mb-4">
        <h2 className="fw-bold mb-0">
          <span className="gradient-text">📋 Manage Transactions</span>
        </h2>
      </div>

      {loading && (
        <div className="text-center my-4">
          <Spinner animation="border" variant="primary" />
        </div>
      )}

      {error && <Alert variant="danger">{error}</Alert>}

      {/* Latest 7 Transactions */}
      <Row className="mb-4 g-4">
        <Col md={12}>
          <Card className="shadow-sm latest-card h-100">
            <Card.Body>
              <h5 className="fw-semibold mb-3">Latest 7 Transactions</h5>
              <div className="latest-7-table-wrap">
                <Table borderless size="sm" className="mb-0 latest-7-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>User</th>
                      <th>Plan</th>
                      <th>Status</th>
                      <th>Coins</th>
                      <th>Price</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latest7.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-muted text-center">
                          No transactions
                        </td>
                      </tr>
                    ) : (
                      latest7.map((tx, idx) => (
                        <tr key={tx.transactionId || idx}>
                          <td className="fw-semibold">{idx + 1}</td>
                          <td className="text-break" style={{ maxWidth: 150 }}>
                            {tx.userEmail}
                          </td>
                          <td>{tx.plan?.name || '-'}</td>
                          <td>
                            <span
                              className={`badge rounded-pill px-2 py-1 fs-6 ${
                                tx.status?.toLowerCase() === 'pending'
                                  ? 'bg-warning text-dark'
                                  : tx.status?.toLowerCase() === 'completed'
                                  ? 'bg-success'
                                  : 'bg-danger'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td>{tx.plan?.totalCoins ?? '-'}</td>
                          <td>
                            {typeof tx.plan?.price === 'number'
                              ? `$${tx.plan.price}`
                              : '-'}
                          </td>
                          <td>{formatDate(tx.transactionDate)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Filter Section */}
      <Row className="mb-4">
        <Col md={12}>
          <Card className="shadow-sm filter-card">
            <Card.Body>
              <h5 className="fw-semibold mb-3">Filters</h5>
              <Form className="d-flex flex-wrap gap-3">
                <Form.Group controlId="statusFilter">
                  <Form.Label>Status</Form.Label>
                  <Form.Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="">All</option>
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                  </Form.Select>
                </Form.Group>

                <Form.Group controlId="planFilter">
                  <Form.Label>Plan</Form.Label>
                  <Form.Select
                    value={planFilter}
                    onChange={(e) => setPlanFilter(e.target.value)}
                  >
                    <option value="">All</option>
                    {planOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Form.Group controlId="emailFilter" style={{ minWidth: 200 }}>
                  <Form.Label>User Email</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Search email..."
                    value={emailFilter}
                    onChange={(e) => setEmailFilter(e.target.value)}
                  />
                </Form.Group>

                <div className="align-self-end">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setStatusFilter('');
                      setPlanFilter('');
                      setEmailFilter('');
                    }}
                  >
                    Clear All
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Main Transactions Table */}
      <Row>
        <Col md={12}>
          <Card className="shadow-sm main-table-card">
            <Card.Body>
              <h5 className="fw-semibold mb-3">All Transactions</h5>
              <div className="table-responsive">
                <Table hover size="sm" className="mb-0">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>User</th>
                      <th>Plan</th>
                      <th>Status</th>
                      <th>Coins</th>
                      <th>Price</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-muted text-center">
                          No matching transactions
                        </td>
                      </tr>
                    ) : (
                      filtered.map((tx, idx) => (
                        <tr key={tx.transactionId || idx}>
                          <td>{idx + 1}</td>
                          <td className="text-break" style={{ maxWidth: 150 }}>
                            {tx.userEmail}
                          </td>
                          <td>{tx.plan?.name || '-'}</td>
                          <td>
                            <span
                              className={`badge rounded-pill px-2 py-1 fs-6 ${
                                tx.status?.toLowerCase() === 'pending'
                                  ? 'bg-warning text-dark'
                                  : tx.status?.toLowerCase() === 'completed'
                                  ? 'bg-success'
                                  : 'bg-danger'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td>{tx.plan?.totalCoins ?? '-'}</td>
                          <td>
                            {typeof tx.plan?.price === 'number'
                              ? `$${tx.plan.price}`
                              : '-'}
                          </td>
                          <td>{formatDate(tx.transactionDate)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default AdminTransactionDashboard;
  