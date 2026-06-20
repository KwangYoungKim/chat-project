package com.mychat.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mychat.domain.ChatParticipant;

public interface ChatParticipantRepository extends JpaRepository<ChatParticipant, Long> {
    Optional<ChatParticipant> findByChatRoomIdAndChatUserId(Long roomId, Long userId);
    void deleteByChatRoomIdAndChatUserId(Long roomId, Long userId);
    List<ChatParticipant> findByChatUserUsername(String username);
    List<ChatParticipant> findByChatRoomId(Long roomId);
    
}