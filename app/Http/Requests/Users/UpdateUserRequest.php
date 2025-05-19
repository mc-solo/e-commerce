<?php

namespace App\Http\Requests\Users;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserRequest extends FormRequest
{
    public function authorize()
    {
        return true;
    }

    public function rules()
    {
        return [
            'name' => 'required|string|max:255',
            // 'email' => 'required|email|unique:users,email',
            // 'phone' => 'nullable|string|max:20',
            'password' => 'nullable|string|min:8',
            'role_id' => ['required', 'exists:roles,id'], // For Spatie
        ];
    }
}