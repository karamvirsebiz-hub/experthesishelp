const mongoose = require("mongoose");

const paperSchema = new mongoose.Schema({
  title: { type: String, required: true },
  year: { type: Number, default: null },
  authors: { type: [String], default: [] },
  url: { type: String, default: "" },
}, { _id: false });

const topicSchema = new mongoose.Schema({
  name: { type: String, required: true },
  brief: { type: String, required: true },
  keywords: { type: [String], required: true },
  write_yourself: { type: String, required: true },
  papers: { type: [paperSchema], default: [] },
}, { _id: false });

const chapterSchema = new mongoose.Schema({
  title: { type: String, required: true },
  topics: { type: [topicSchema], required: true },
}, { _id: false });

module.exports = new mongoose.Schema({
  chapters: { type: [chapterSchema], required: true },
}, { _id: false });
