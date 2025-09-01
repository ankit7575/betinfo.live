// src/components/dashboard/pages/keys-coins/OfferTemplates.jsx

import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  listOffers,
  createOffer,
  updateOffer,
  deleteOffer,
  clearErrors
} from '../../../../actions/offerActions';
import {
  Table,
  Spinner,
  Alert,
  Button,
  Modal,
  Form,
} from 'react-bootstrap';

const OfferTemplates = () => {
  const dispatch = useDispatch();

  // Grab all four slices
  const { loading, error, offers } = useSelector((state) => state.offerList);
  const { loading: creating, error: createError } = useSelector((state) => state.offerCreate);
  const { loading: updating, error: updateError } = useSelector((state) => state.offerUpdate);
  const { loading: deleting, error: deleteError } = useSelector((state) => state.offerDelete);

  // Modal & form state
  const [showAdd, setShowAdd] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [category, setCategory] = useState('gold');
  const [count, setCount] = useState(1);

  // Refresh list after any CRUD
  useEffect(() => {
    dispatch(listOffers());
  }, [dispatch, creating, updating, deleting]);

  // Bubble up errors
  useEffect(() => {
    if (error || createError || updateError || deleteError) {
      alert(error || createError || updateError || deleteError);
      dispatch(clearErrors());
    }
  }, [error, createError, updateError, deleteError, dispatch]);

  // Handlers
  const openAdd = () => {
    setCategory('gold');
    setCount(1);
    setShowAdd(true);
  };
  const handleAdd = () => {
    // <-- pass two separate args, not an object
    dispatch(createOffer(category, count));
    setShowAdd(false);
  };

  const openEdit = (offer) => {
    setCurrentId(offer._id);
    setCategory(offer.category);
    setCount(offer.count);
    setShowEdit(true);
  };
  const handleEdit = () => {
    // <-- pass three separate args
    dispatch(updateOffer(currentId, category, count));
    setShowEdit(false);
  };

  const handleDelete = (id) => {
    if (window.confirm('Delete this offer template?')) {
      dispatch(deleteOffer(id));
    }
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3>Signup-Offer Templates</h3>
        <Button onClick={openAdd}>New Offer Template</Button>
      </div>

      {loading ? (
        <Spinner animation="border" />
      ) : offers && offers.length > 0 ? (
        <Table bordered hover>
          <thead>
            <tr>
              <th>Category</th>
              <th>Count</th>
              <th>Created At</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {offers.map((o) => (
              <tr key={o._id}>
                <td>{o.category}</td>
                <td>{o.count}</td>
                <td>{new Date(o.createdAt).toLocaleString()}</td>
                <td>
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    className="me-2"
                    onClick={() => openEdit(o)}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    onClick={() => handleDelete(o._id)}
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Alert variant="info">No offer templates found.</Alert>
      )}

      {/* Add Modal */}
      <Modal show={showAdd} onHide={() => setShowAdd(false)}>
        <Modal.Header closeButton>
          <Modal.Title>New Offer Template</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Category</Form.Label>
            <Form.Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={creating}
            >
              <option value="gold">Gold</option>
              <option value="diamond">Diamond</option>
            </Form.Select>
          </Form.Group>
          <Form.Group>
            <Form.Label>Count</Form.Label>
            <Form.Control
              type="number"
              min={1}
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value, 10) || 1)}
              disabled={creating}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowAdd(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleAdd} disabled={creating}>
            {creating ? 'Saving…' : 'Create'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Edit Modal */}
      <Modal show={showEdit} onHide={() => setShowEdit(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Edit Offer Template</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Category</Form.Label>
            <Form.Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={updating}
            >
              <option value="gold">Gold</option>
              <option value="diamond">Diamond</option>
            </Form.Select>
          </Form.Group>
          <Form.Group>
            <Form.Label>Count</Form.Label>
            <Form.Control
              type="number"
              min={1}
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value, 10) || 1)}
              disabled={updating}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowEdit(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleEdit} disabled={updating}>
            {updating ? 'Updating…' : 'Update'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default OfferTemplates;
