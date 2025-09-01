// src/components/ViewUserKeysCoins/Section.jsx

import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getAllUsersKeysAndCoins } from '../../../../actions/coinAction';
import { adminAddCoins } from '../../../../actions/userAction';
import {
  Table,
  Spinner,
  Alert,
  Badge,
  Button,
  Collapse,
  Form,
  Modal,
  InputGroup,
} from 'react-bootstrap';
import './ViewUserKeysCoins.css';

const Section = () => {
  const dispatch = useDispatch();
  const { loading, error, allUserCoinsAndKeys = [] } = useSelector(
    (state) => state.coin || {}
  );

  // ─── Table & Filters state
  const [openRows, setOpenRows] = useState({});      // { [userId]: bool }
  const [filteredData, setFilteredData] = useState([]);
  const [emailFilter, setEmailFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // ─── Modal state
  const [showModal, setShowModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [category, setCategory] = useState('gold');
  const [count, setCount] = useState(1);

  // 1) Load on mount
  useEffect(() => {
    dispatch(getAllUsersKeysAndCoins());
  }, [dispatch]);

  // 2) Sync filteredData
  useEffect(() => {
    setFilteredData(allUserCoinsAndKeys);
  }, [allUserCoinsAndKeys]);

  // 3) Apply filters
  const applyFilters = useCallback(() => {
    let data = allUserCoinsAndKeys;

    if (emailFilter) {
      data = data.filter((u) =>
        u.userEmail.toLowerCase().includes(emailFilter.toLowerCase())
      );
    }
    if (statusFilter !== 'All') {
      data = data.filter((u) =>
        u.coins.some((c) => {
          if (statusFilter === 'Unused') return !c.usedAt;
          if (statusFilter === 'Used') return c.usedAt && !c.isRedeemedRecently;
          if (statusFilter === 'Used (Last 24h)') return c.usedAt && c.isRedeemedRecently;
          return false;
        })
      );
    }

    setFilteredData(data);
  }, [allUserCoinsAndKeys, emailFilter, statusFilter]);

  useEffect(() => {
    applyFilters();
  }, [emailFilter, statusFilter, applyFilters]);

  // Toggle history row open/closed
  const toggleRow = (userId) => {
    setOpenRows((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  // Open “Add Coins” modal
  const openAddModal = (userId) => {
    setSelectedUserId(userId);
    setCategory('gold');
    setCount(1);
    setShowModal(true);
  };

  // Submit Add-Coins
  const handleModalSubmit = async () => {
    try {
      await dispatch(adminAddCoins(selectedUserId, category, count));
      alert(`Added ${count} ${category} coin${count > 1 ? 's' : ''}.`);
      await dispatch(getAllUsersKeysAndCoins());
      setShowModal(false);
    } catch (err) {
      alert(err.payload || err.message || 'Failed to add coins.');
    }
  };

  return (
    <>
      <div className="container-fluid view-keys-coins mt-4">
        <h2 className="mb-3">🔑 User Keys & Coins</h2>

        {/* Filters */}
        <div className="row mb-3">
          <div className="col-md-4">
            <InputGroup>
              <Form.Control
                placeholder="Search by Email"
                value={emailFilter}
                onChange={(e) => setEmailFilter(e.target.value)}
              />
            </InputGroup>
          </div>
          <div className="col-md-4">
            <Form.Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {['All', 'Unused', 'Used', 'Used (Last 24h)'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Form.Select>
          </div>
        </div>

        {/* Table / Spinner / Error */}
        {loading ? (
          <div className="text-center my-4">
            <Spinner animation="border" />
          </div>
        ) : error ? (
          <Alert variant="danger">{error}</Alert>
        ) : (
          <div className="table-responsive">
            <Table bordered hover className="text-center align-middle">
              <thead className="table-dark">
                <tr>
                  <th>User Email</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.length > 0 ? (
                  filteredData.map((user) => (
                    <React.Fragment key={user.userId}>
                      <tr>
                        <td>{user.userEmail}</td>
                        <td>
                          <Button
                            size="sm"
                            className="me-2"
                            onClick={() => toggleRow(user.userId)}
                          >
                            {openRows[user.userId] ? 'Hide Details' : 'View Details'}
                          </Button>
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => openAddModal(user.userId)}
                          >
                            Add Coins
                          </Button>
                        </td>
                      </tr>

                      {/* Expanded history */}
                      <tr>
                        <td colSpan="2" className="p-0">
                          <Collapse in={openRows[user.userId]}>
                            <div>
                              <Table bordered size="sm" className="mb-0">
                                <thead className="table-secondary">
                                  <tr>
                                    <th>Key</th>
                                    <th>Coin Code</th>
                                    <th>Status</th>
                                    <th>Used At</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {user.coins.length > 0 ? (
                                    user.coins.map((coin, idx) => {
                                      const keyObj = user.keys[idx] || {};
                                      return (
                                        <tr key={idx}>
                                          <td>{keyObj.shareableCode || '—'}</td>
                                          <td>{coin.shareableCode}</td>
                                          <td>
                                            <Badge
                                              bg={
                                                coin.usedAt
                                                  ? coin.isRedeemedRecently
                                                    ? 'success'
                                                    : 'secondary'
                                                  : 'warning'
                                              }
                                            >
                                              {coin.usedAt
                                                ? coin.isRedeemedRecently
                                                  ? 'Used (Last 24h)'
                                                  : 'Used'
                                                : 'Unused'}
                                            </Badge>
                                          </td>
                                          <td>
                                            {coin.usedAt
                                              ? new Date(coin.usedAt).toLocaleString()
                                              : '—'}
                                          </td>
                                        </tr>
                                      );
                                    })
                                  ) : (
                                    <tr>
                                      <td colSpan="4" className="text-muted">
                                        No coins/keys found
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </Table>
                            </div>
                          </Collapse>
                        </td>
                      </tr>
                    </React.Fragment>
                  ))
                ) : (
                  <tr>
                    <td colSpan="2" className="text-muted">
                      No users found
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        )}
      </div>

      {/* Add Coins Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Add Coins</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Category</Form.Label>
            <Form.Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="gold">Gold</option>
              <option value="diamond">Diamond</option>
            </Form.Select>
          </Form.Group>
          <Form.Group>
            <Form.Label>Quantity</Form.Label>
            <Form.Control
              type="number"
              min={1}
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value, 10) || 1)}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleModalSubmit}>
            Add {count} {category}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default Section;
