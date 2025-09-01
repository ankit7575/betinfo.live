const OfferTemplate = require("../models/offerTemplateModel");
const ErrorHandler = require("../utils/errorhandler");
const catchAsyncErrors = require("../middleware/catchAsyncErrors");
// Create
exports.createOfferTemplate = catchAsyncErrors(async (req, res, next) => {
  const { category, count } = req.body;
  if (!["gold","diamond"].includes(category)) 
    return next(new ErrorHandler("Invalid category",400));
  const num = parseInt(count,10);
  if (isNaN(num)||num<1) 
    return next(new ErrorHandler("Count must be >= 1",400));

  const offer = await OfferTemplate.create({ category, count:num });
  res.status(201).json({ success:true, offer });
});

// Read all
exports.viewOfferTemplates = catchAsyncErrors(async (req, res) => {
  const offers = await OfferTemplate.find();
  res.json({ success:true, offers });
});

// Update
exports.editOfferTemplate = catchAsyncErrors(async (req, res, next) => {
  const { offerId } = req.params;
  const { category, count } = req.body;
  const update = {};
  if (category) {
    if (!["gold","diamond"].includes(category))
      return next(new ErrorHandler("Invalid category",400));
    update.category = category;
  }
  if (count) {
    const num = parseInt(count,10);
    if (isNaN(num)||num<1)
      return next(new ErrorHandler("Count must be >= 1",400));
    update.count = num;
  }
  const offer = await OfferTemplate.findByIdAndUpdate(offerId, update, { new:true, runValidators:true });
  if (!offer) return next(new ErrorHandler("Offer not found",404));
  res.json({ success:true, offer });
});

// Delete
exports.deleteOfferTemplate = catchAsyncErrors(async (req, res, next) => {
  const { offerId } = req.params;
  const offer = await OfferTemplate.findByIdAndDelete(offerId);
  if (!offer) return next(new ErrorHandler("Offer not found",404));
  res.json({ success:true, message:"Offer template deleted" });
});
