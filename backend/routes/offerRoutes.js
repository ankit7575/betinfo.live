const express = require("express");
const router  = express.Router();
const { isAuthenticatedUser, authorizeRoles } = require("../middleware/auth");
const {
  createOfferTemplate,
  viewOfferTemplates,
  editOfferTemplate,
  deleteOfferTemplate
} = require("../controller/offerController");

// … your existing auth routes …

// Admin: manage signup‐offer templates
router.post(
  "/admin/offers",
  isAuthenticatedUser, authorizeRoles("admin"),
  createOfferTemplate
);
router.get(
  "/admin/offers",
  isAuthenticatedUser, authorizeRoles("admin"),
  viewOfferTemplates
);
router.put(
  "/admin/offers/:offerId",
  isAuthenticatedUser, authorizeRoles("admin"),
  editOfferTemplate
);
router.delete(
  "/admin/offers/:offerId",
  isAuthenticatedUser, authorizeRoles("admin"),
  deleteOfferTemplate
);

module.exports = router;
