const authService = require('../services/authService');

const register = async (req, res) => {
  try {
    const user = await authService.registerUser(req.body);
    return res.status(201).json({
      message: 'User registered successfully',
      user,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message });
  }
};

module.exports = { register };
