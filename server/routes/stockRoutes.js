const express = require("express");
const router = express.Router();
const stockController = require("../controllers/stockController");

router.get("/history", stockController.getStockHistory);
router.get("/:id", stockController.getAdjustmentDetails);
router.post("/adjust", stockController.adjustStock);
router.put("/:id", stockController.updateStockAdjustment);
router.delete("/:id", stockController.deleteStockAdjustment);

module.exports = router;
