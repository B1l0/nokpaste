from flask import Flask, request, jsonify, render_template, abort
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime, timedelta, timezone
import string
import random
import os

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///kpaste.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

class Paste(db.Model):
    id = db.Column(db.String(32), primary_key=True)
    data = db.Column(db.Text, nullable=False)
    vector = db.Column(db.String(128), nullable=False)
    salt = db.Column(db.String(128), nullable=False)
    burn = db.Column(db.Boolean, default=False)
    password = db.Column(db.Boolean, default=False)
    expires_at = db.Column(db.DateTime, nullable=True)

with app.app_context():
    db.create_all()

def generate_id(length=8):
    characters = string.ascii_letters + string.digits
    return ''.join(random.choice(characters) for _ in range(length))

@app.route('/')
@app.route('/new')
def new_paste():
    return render_template('new.html')

@app.route('/api/components/paste', methods=['POST'])
def create_paste():
    content = request.json

    if not content or 'data' not in content:
        return jsonify({"error": "Invalid payload"}), 400

    paste_id = generate_id()

    validity = content.get('validity', '1d')
    expires_at = datetime.now(timezone.utc)
    if validity == '1h':
        expires_at += timedelta(hours=1)
    elif validity == '1d':
        expires_at += timedelta(days=1)
    elif validity == '1w':
        expires_at += timedelta(weeks=1)
    elif validity == '1m':
        expires_at += timedelta(days=30)
    elif validity == '1y':
        expires_at += timedelta(days=365)
    else: # never
        expires_at = None

    paste = Paste(
        id=paste_id,
        data=content['data'],
        vector=content.get('vector', ''),
        salt=content.get('salt', ''),
        burn=content.get('burn', False),
        password=content.get('password', False),
        expires_at=expires_at
    )

    db.session.add(paste)
    db.session.commit()

    return jsonify({"data": paste_id})

@app.route('/<paste_id>')
def show_paste(paste_id):
    return render_template('show.html', paste_id=paste_id)

@app.route('/api/components/paste/<paste_id>', methods=['GET'])
def get_paste(paste_id):
    paste = Paste.query.get(paste_id)

    if not paste:
        return jsonify({"error": "Paste not found"}), 404

    if paste.expires_at and paste.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        db.session.delete(paste)
        db.session.commit()
        return jsonify({"error": "Paste expired"}), 404

    response_data = {
        "id": paste.id,
        "data": paste.data,
        "vector": paste.vector,
        "salt": paste.salt,
        "burn": paste.burn,
        "password": paste.password,
        "expires_at": paste.expires_at.isoformat() if paste.expires_at else None
    }

    if paste.burn:
        db.session.delete(paste)
        db.session.commit()

    return jsonify(response_data)

if __name__ == '__main__':
    app.run(debug=True, port=3000)
