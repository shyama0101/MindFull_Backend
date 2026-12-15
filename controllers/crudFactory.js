// Builds create / list / remove handlers for a user-owned Mongoose model.
// `fields` is the whitelist of body fields accepted on create.
module.exports = function crudFactory(Model, fields) {
  return {
    create: async (req, res, next) => {
      try {
        const data = { user: req.user._id };
        fields.forEach((f) => { if (req.body[f] !== undefined) data[f] = req.body[f]; });
        const doc = await Model.create(data);
        res.status(201).json(doc);
      } catch (err) { next(err); }
    },
    list: async (req, res, next) => {
      try {
        const docs = await Model.find({ user: req.user._id }).sort({ createdAt: -1 });
        res.json(docs);
      } catch (err) { next(err); }
    },
    remove: async (req, res, next) => {
      try {
        const deleted = await Model.findOneAndDelete({ _id: req.params.id, user: req.user._id });
        if (!deleted) return res.status(404).json({ message: "Entry not found" });
        res.json({ message: "Deleted" });
      } catch (err) { next(err); }
    }
  };
};
